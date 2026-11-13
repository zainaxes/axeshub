import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { AnthropicProviderAdapter } from "../providers/anthropic";
import { resolveModelCapabilities } from "../providers/capabilities";
import { GeminiProviderAdapter } from "../providers/gemini";
import { OpenAIProviderAdapter } from "../providers/openai";
import { OpenAICompatibleProviderAdapter } from "../providers/openai-compatible";
import { NormalizedProviderError } from "../providers/types";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

function makeSseResponse(chunks: string[]): Response {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const enc = new TextEncoder();
      for (const c of chunks) {
        controller.enqueue(enc.encode(c));
      }
      controller.close();
    },
  });
  return new Response(stream, {
    status: 200,
    headers: { "Content-Type": "text/event-stream" },
  });
}

describe("Phase 2 Multi-Provider BYOK Adapters & Capability Registry", () => {
  it("parses Gemini SSE deltas, thinking, tool calls, and cached token usage", async () => {
    let capturedUrl = "";
    globalThis.fetch = (async (input: any) => {
      capturedUrl = String(input);
      return makeSseResponse([
        `data: ${JSON.stringify({
          candidates: [
            {
              content: {
                parts: [{ thought: true, text: "Checking catalog..." }],
              },
            },
          ],
        })}\n\n`,
        `data: ${JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  { text: "Let me look that up." },
                  { functionCall: { name: "products_list", args: { limit: 5 } } },
                ],
              },
              finishReason: "STOP",
            },
          ],
          usageMetadata: {
            promptTokenCount: 1200,
            cachedContentTokenCount: 800,
            candidatesTokenCount: 45,
            thoughtsTokenCount: 30,
            totalTokenCount: 1275,
          },
        })}\n\n`,
      ]);
    }) as any;

    const adapter = new GeminiProviderAdapter();
    const deltas: string[] = [];
    const res = await adapter.generate({
      modelId: "gemini-2.5-flash",
      apiKey: "AIzaFakeKey123456",
      staticSystemPrompt: "Static core",
      stableDomainContext: "Store X",
      messages: [{ id: "1", role: "user", parts: [{ type: "text", text: "List products" }], createdAt: "t0" }],
      tools: [{ name: "products_list", description: "List", jsonSchema: { type: "object", properties: {} } }],
      reasoningLevel: "medium",
      onDelta: (d) => {
        if (d.text) deltas.push(d.text);
      },
    });

    assert.ok(capturedUrl.includes("gemini-2.5-flash:streamGenerateContent"));
    assert.equal(res.thinking, "Checking catalog...");
    assert.equal(res.text, "Let me look that up.");
    assert.deepEqual(deltas, ["Let me look that up."]);
    assert.equal(res.toolCalls.length, 1);
    assert.equal(res.toolCalls[0].fnName, "products_list");
    assert.deepEqual(res.toolCalls[0].args, { limit: 5 });
    assert.equal(res.usage.cachedInputTokens, 800);
    assert.equal(res.usage.reasoningTokens, 30);
    assert.equal(res.usage.usageSource, "provider_reported");
  });

  it("stitches OpenAI SSE chunked tool call arguments and configures prompt_cache_key & reasoning_effort", async () => {
    let capturedBody: any = null;
    globalThis.fetch = (async (_url: any, init: any) => {
      capturedBody = JSON.parse(String(init.body));
      return makeSseResponse([
        `data: ${JSON.stringify({
          choices: [
            {
              delta: {
                tool_calls: [
                  { index: 0, id: "call_abc", function: { name: "orders_refund", arguments: '{"ord' } },
                ],
              },
            },
          ],
        })}\n\n`,
        `data: ${JSON.stringify({
          choices: [
            {
              delta: {
                tool_calls: [{ index: 0, function: { arguments: 'erId":"ORD-9"}' } }],
              },
              finish_reason: "tool_calls",
            },
          ],
        })}\n\n`,
        `data: ${JSON.stringify({
          choices: [],
          usage: {
            prompt_tokens: 900,
            completion_tokens: 40,
            total_tokens: 940,
            prompt_tokens_details: { cached_tokens: 512 },
            completion_tokens_details: { reasoning_tokens: 18 },
          },
        })}\n\n`,
        `data: [DONE]\n\n`,
      ]);
    }) as any;

    const adapter = new OpenAIProviderAdapter();
    const res = await adapter.generate({
      modelId: "o4-mini",
      apiKey: "sk-proj-fake",
      staticSystemPrompt: "Core instructions",
      messages: [{ id: "1", role: "user", parts: [{ type: "text", text: "Refund" }], createdAt: "t0" }],
      tools: [{ name: "orders_refund", description: "Refund", jsonSchema: { type: "object", properties: {} } }],
      reasoningLevel: "high",
      onDelta: () => {},
    });

    assert.equal(capturedBody.messages[0].role, "developer");
    assert.equal(capturedBody.reasoning_effort, "high");
    assert.ok(String(capturedBody.prompt_cache_key).startsWith("axes_"));
    assert.equal("temperature" in capturedBody, false);
    assert.equal(res.toolCalls[0].fnName, "orders_refund");
    assert.deepEqual(res.toolCalls[0].args, { orderId: "ORD-9" });
    assert.equal(res.usage.cachedInputTokens, 512);
    assert.equal(res.usage.reasoningTokens, 18);
  });

  it("sends Anthropic ephemeral cache_control headers and tracks cache read/creation tokens", async () => {
    let capturedBody: any = null;
    let capturedHeaders: any = null;
    globalThis.fetch = (async (_url: any, init: any) => {
      capturedHeaders = init.headers;
      capturedBody = JSON.parse(String(init.body));
      return makeSseResponse([
        `event: message_start\ndata: ${JSON.stringify({
          type: "message_start",
          message: {
            usage: {
              input_tokens: 150,
              cache_read_input_tokens: 1800,
              cache_creation_input_tokens: 200,
            },
          },
        })}\n\n`,
        `event: content_block_start\ndata: ${JSON.stringify({
          type: "content_block_start",
          index: 0,
          content_block: { type: "tool_use", id: "toolu_1", name: "store_overview" },
        })}\n\n`,
        `event: content_block_delta\ndata: ${JSON.stringify({
          type: "content_block_delta",
          index: 0,
          delta: { type: "input_json_delta", partial_json: '{"detail":true}' },
        })}\n\n`,
        `event: message_delta\ndata: ${JSON.stringify({
          type: "message_delta",
          delta: { stop_reason: "tool_use" },
          usage: { output_tokens: 33 },
        })}\n\n`,
      ]);
    }) as any;

    const adapter = new AnthropicProviderAdapter();
    const res = await adapter.generate({
      modelId: "claude-sonnet-4-20250514",
      apiKey: "sk-ant-fake",
      staticSystemPrompt: "Static system core",
      stableDomainContext: "Store context",
      messages: [{ id: "1", role: "user", parts: [{ type: "text", text: "Overview" }], createdAt: "t0" }],
      tools: [{ name: "store_overview", description: "Overview", jsonSchema: { type: "object", properties: {} } }],
      reasoningLevel: "medium",
      onDelta: () => {},
    });

    assert.equal(capturedHeaders["anthropic-version"], "2023-06-01");
    assert.deepEqual(capturedBody.system[0].cache_control, { type: "ephemeral" });
    assert.deepEqual(capturedBody.tools[0].cache_control, { type: "ephemeral" });
    assert.equal(res.toolCalls[0].fnName, "store_overview");
    assert.deepEqual(res.toolCalls[0].args, { detail: true });
    assert.equal(res.usage.cachedInputTokens, 1800);
    assert.equal(res.usage.cacheWriteTokens, 200);
    assert.equal(res.usage.inputTokens, 2150);
    assert.equal(res.usage.outputTokens, 33);
  });

  it("blocks SSRF custom base URLs, marks omitted usage as estimated, and never fails over silently", async () => {
    const custom = new OpenAICompatibleProviderAdapter("custom");

    await assert.rejects(
      () =>
        custom.generate({
          modelId: "llama-3.3-70b",
          apiKey: "test-key",
          customBaseUrl: "http://169.254.169.254/latest",
          staticSystemPrompt: "Core",
          messages: [{ id: "1", role: "user", parts: [{ type: "text", text: "Hi" }], createdAt: "t0" }],
          tools: [],
          reasoningLevel: "low",
        }),
      (err: any) => err instanceof NormalizedProviderError && err.kind === "invalid_request"
    );

    // Non-tool embedding model must fail explicitly without switching model
    const embedCap = resolveModelCapabilities("openai", "text-embedding-3-large");
    assert.equal(embedCap.supportsToolCalling, false);

    const openai = new OpenAIProviderAdapter();
    await assert.rejects(
      () =>
        openai.generate({
          modelId: "text-embedding-3-large",
          apiKey: "sk-test",
          staticSystemPrompt: "Core",
          messages: [{ id: "1", role: "user", parts: [{ type: "text", text: "Hi" }], createdAt: "t0" }],
          tools: [{ name: "products_list", description: "List", jsonSchema: { type: "object", properties: {} } }],
          reasoningLevel: "low",
        }),
      (err: any) => err instanceof NormalizedProviderError && err.kind === "invalid_request"
    );

    // Honest estimation when OpenAI-compatible gateway omits usage object + 429 normalization
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ choices: [{ message: { content: "Gateway ok" }, finish_reason: "stop" }] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })) as any;

    const okRes = await custom.generate({
      modelId: "qwen-2.5-72b",
      apiKey: "test-key",
      customBaseUrl: "https://gateway.example.com/v1",
      staticSystemPrompt: "Core",
      messages: [{ id: "1", role: "user", parts: [{ type: "text", text: "Hello" }], createdAt: "t0" }],
      tools: [],
      reasoningLevel: "low",
    });
    assert.equal(okRes.text, "Gateway ok");
    assert.equal(okRes.usage.usageSource, "estimated");

    // Verify 429 rate limit mapping preserves Retry-After
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ error: { message: "Quota exceeded" } }), {
        status: 429,
        headers: { "Retry-After": "2" },
      })) as any;

    await assert.rejects(
      () =>
        custom.generate({
          modelId: "qwen-2.5-72b",
          apiKey: "test-key",
          customBaseUrl: "https://gateway.example.com/v1",
          staticSystemPrompt: "Core",
          messages: [{ id: "1", role: "user", parts: [{ type: "text", text: "Hello" }], createdAt: "t0" }],
          tools: [],
          reasoningLevel: "low",
        }),
      (err: any) =>
        err instanceof NormalizedProviderError &&
        err.kind === "rate_limit" &&
        err.retryable === true &&
        err.retryAfterMs === 2000 &&
        err.modelId === "qwen-2.5-72b"
    );
  });
});
