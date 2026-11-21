import { createOpenAI } from "@ai-sdk/openai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createGroq } from "@ai-sdk/groq";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import type { LanguageModel } from "ai";

export type BYOKProviderType =
  | "openrouter"
  | "groq"
  | "ollama"
  | "openai"
  | "anthropic"
  | "gemini"
  | "platform";

export interface BYOKConfig {
  provider: BYOKProviderType;
  modelId?: string;
  apiKey?: string;
  baseUrl?: string;
}

/**
 * Server-side BYOK Resolver
 * Resolves a unified Vercel AI SDK LanguageModel instance based on merchant's
 * encrypted configuration or free-tier fallback defaults.
 */
export function resolveBYOKModel(config: BYOKConfig): LanguageModel {
  const provider = config.provider || "openrouter";
  const modelId = config.modelId?.trim();

  switch (provider) {
    case "groq": {
      const apiKey = config.apiKey || process.env.GROQ_API_KEY;
      if (!apiKey) {
        throw new Error("Groq API key is missing. Please provide a BYOK key in agent settings.");
      }
      const groq = createGroq({ apiKey });
      return groq(modelId || "llama-3.1-8b-instant");
    }

    case "openrouter": {
      const apiKey = config.apiKey || process.env.OPENROUTER_API_KEY;
      if (!apiKey) {
        throw new Error("OpenRouter API key is missing. Please provide a BYOK key in agent settings.");
      }
      const openrouter = createOpenRouter({ apiKey });
      return openrouter(modelId || "qwen/qwen-2.5-coder-7b-instruct:free");
    }

    case "ollama": {
      const baseUrl = (config.baseUrl || process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434/v1").replace(/\/$/, "");
      const ollamaClient = createOpenAI({
        baseURL: baseUrl,
        apiKey: "ollama",
      });
      return ollamaClient(modelId || "qwen2.5-coder:7b");
    }

    case "openai": {
      const apiKey = config.apiKey || process.env.OPENAI_API_KEY;
      if (!apiKey) {
        throw new Error("OpenAI API key is missing. Please configure your key in settings.");
      }
      const openai = createOpenAI({ apiKey });
      return openai(modelId || "gpt-4o-mini");
    }

    case "anthropic": {
      const apiKey = config.apiKey || process.env.ANTHROPIC_API_KEY;
      if (!apiKey) {
        throw new Error("Anthropic API key is missing. Please configure your key in settings.");
      }
      const anthropic = createAnthropic({ apiKey });
      return anthropic(modelId || "claude-3-5-sonnet-20241022");
    }

    case "gemini": {
      const apiKey = config.apiKey || process.env.GEMINI_API_KEY;
      if (!apiKey) {
        throw new Error("Google Gemini API key is missing. Please configure your key in settings.");
      }
      const google = createGoogleGenerativeAI({ apiKey });
      return google(modelId || "gemini-2.5-flash");
    }

    case "platform":
    default: {
      if (process.env.GROQ_API_KEY) {
        const groq = createGroq({ apiKey: process.env.GROQ_API_KEY });
        return groq(modelId || "llama-3.1-8b-instant");
      }
      if (process.env.OPENROUTER_API_KEY) {
        const openrouter = createOpenRouter({ apiKey: process.env.OPENROUTER_API_KEY });
        return openrouter(modelId || "qwen/qwen-2.5-coder-7b-instruct:free");
      }
      if (process.env.GEMINI_API_KEY) {
        const google = createGoogleGenerativeAI({ apiKey: process.env.GEMINI_API_KEY });
        return google(modelId || "gemini-2.5-flash");
      }
      if (process.env.OPENAI_API_KEY) {
        const openai = createOpenAI({ apiKey: process.env.OPENAI_API_KEY });
        return openai(modelId || "gpt-4o-mini");
      }
      throw new Error(
        "No AI provider key is configured on the platform or in your BYOK settings. Please add an API key."
      );
    }
  }
}
