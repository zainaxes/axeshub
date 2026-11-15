import test from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";
import { toProviderJsonSchema, sanitizeGeminiSchema } from "../providers/types";
import { buildAllCommerceTools } from "../tools/commerce";

test("Gemini Schema Sanitizer: eliminates exclusiveMinimum and unsupported draft keywords", () => {
  // Test schema with positive numbers, bounds, and draft-2020 keywords
  const testZodSchema = z.object({
    name: z.string().min(1).max(100),
    price: z.number().positive().describe("Sale price"),
    limit: z.number().int().positive().optional(),
    tags: z.array(z.string()).optional(),
  });

  const providerSchema = toProviderJsonSchema(testZodSchema);
  const geminiSchema = sanitizeGeminiSchema(providerSchema);
  const jsonStr = JSON.stringify(geminiSchema);

  assert.ok(!jsonStr.includes("exclusiveMinimum"), "Must not contain exclusiveMinimum");
  assert.ok(!jsonStr.includes("exclusiveMaximum"), "Must not contain exclusiveMaximum");
  assert.ok(!jsonStr.includes("$schema"), "Must not contain $schema");
  assert.ok(!jsonStr.includes("additionalProperties"), "Must not contain additionalProperties");

  // Validate all built-in commerce tools
  const allTools = buildAllCommerceTools();
  for (const tool of allTools) {
    const raw = toProviderJsonSchema(tool.inputSchema);
    const sanitized = sanitizeGeminiSchema(raw);
    const s = JSON.stringify(sanitized);

    assert.ok(
      !s.includes("exclusiveMinimum"),
      `Tool ${tool.name} emitted exclusiveMinimum in sanitized schema`
    );
    assert.ok(
      !s.includes("exclusiveMaximum"),
      `Tool ${tool.name} emitted exclusiveMaximum in sanitized schema`
    );
    assert.ok(
      !s.includes("$schema"),
      `Tool ${tool.name} emitted $schema in sanitized schema`
    );
    assert.ok(
      !s.includes("additionalProperties"),
      `Tool ${tool.name} emitted additionalProperties in sanitized schema`
    );
  }
});
