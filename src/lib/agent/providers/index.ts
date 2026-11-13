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
  registry.register(new OpenAICompatibleProviderAdapter("custom"));
  return registry;
}
