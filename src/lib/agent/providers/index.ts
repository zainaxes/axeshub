import { AnthropicProviderAdapter } from "./anthropic";
import { GeminiProviderAdapter } from "./gemini";
import { OpenAIProviderAdapter } from "./openai";
import { OpenAICompatibleProviderAdapter } from "./openai-compatible";
import { ProviderAdapterRegistry } from "./types";

export * from "./types";
export * from "./capabilities";
export * from "./gemini";
export * from "./openai";
export * from "./anthropic";
export * from "./openai-compatible";

export function createDefaultProviderRegistry(): ProviderAdapterRegistry {
  const registry = new ProviderAdapterRegistry();
  registry.register(new GeminiProviderAdapter());
  registry.register(new OpenAIProviderAdapter());
  registry.register(new AnthropicProviderAdapter());
  registry.register(new OpenAICompatibleProviderAdapter("openrouter"));
  registry.register(new OpenAICompatibleProviderAdapter("groq"));
  registry.register(new OpenAICompatibleProviderAdapter("nvidia"));
  registry.register(new OpenAICompatibleProviderAdapter("ollama"));
  registry.register(new OpenAICompatibleProviderAdapter("openhands"));
  registry.register(new OpenAICompatibleProviderAdapter("cerebras"));
  registry.register(new OpenAICompatibleProviderAdapter("sambanova"));
  registry.register(new OpenAICompatibleProviderAdapter("together"));
  registry.register(new OpenAICompatibleProviderAdapter("mistral"));
  registry.register(new OpenAICompatibleProviderAdapter("deepseek"));
  registry.register(new OpenAICompatibleProviderAdapter("cohere"));
  registry.register(new OpenAICompatibleProviderAdapter("perplexity"));
  registry.register(new OpenAICompatibleProviderAdapter("local"));
  registry.register(new OpenAICompatibleProviderAdapter("litellm"));
  registry.register(new OpenAICompatibleProviderAdapter("custom"));
  return registry;
}
