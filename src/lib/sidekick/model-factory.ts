import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createGroq } from "@ai-sdk/groq";
import type { LanguageModel } from "ai";
import { SIDEKICK_PROVIDERS, type SidekickProviderId } from "./byok";

export interface ResolvedByokModel {
  model: LanguageModel;
  provider: SidekickProviderId;
  modelId: string;
}

function normalizeProvider(raw: string | null): SidekickProviderId {
  const val = (raw || "").trim().toLowerCase();
  if (
    val === "google" ||
    val === "openai" ||
    val === "anthropic" ||
    val === "groq" ||
    val === "custom"
  ) {
    return val;
  }
  return "google";
}

export function resolveByokLanguageModel(request: Request): ResolvedByokModel {
  const provider = normalizeProvider(request.headers.get("x-ai-provider"));
  const headerKey = (request.headers.get("x-ai-key") || "").trim();
  const headerModel = (request.headers.get("x-ai-model") || "").trim();
  const headerBaseUrl = (request.headers.get("x-ai-base-url") || "").trim();

  const modelId = headerModel || SIDEKICK_PROVIDERS[provider].defaultModel;

  switch (provider) {
    case "google": {
      const apiKey = headerKey || process.env.GEMINI_API_KEY || "";
      if (!apiKey) {
        throw new Error(
          "Missing Google Gemini API key. Please add your API key in Settings -> AI Sidekick."
        );
      }
      const google = createGoogleGenerativeAI({ apiKey });
      return { model: google(modelId), provider, modelId };
    }

    case "openai": {
      const apiKey = headerKey || process.env.OPENAI_API_KEY || "";
      if (!apiKey) {
        throw new Error(
          "Missing OpenAI API key. Please add your API key in Settings -> AI Sidekick."
        );
      }
      const openai = createOpenAI({ apiKey });
      return { model: openai(modelId), provider, modelId };
    }

    case "anthropic": {
      const apiKey = headerKey || process.env.ANTHROPIC_API_KEY || "";
      if (!apiKey) {
        throw new Error(
          "Missing Anthropic API key. Please add your API key in Settings -> AI Sidekick."
        );
      }
      const anthropic = createAnthropic({ apiKey });
      return { model: anthropic(modelId), provider, modelId };
    }

    case "groq": {
      const apiKey = headerKey || process.env.GROQ_API_KEY || "";
      if (!apiKey) {
        throw new Error(
          "Missing Groq API key. Please add your API key in Settings -> AI Sidekick."
        );
      }
      const groq = createGroq({ apiKey });
      return { model: groq(modelId), provider, modelId };
    }

    case "custom": {
      if (!headerBaseUrl) {
        throw new Error(
          "Missing Base URL for Custom OpenAI-Compatible provider. Please configure it in Settings -> AI Sidekick."
        );
      }
      const custom = createOpenAI({
        apiKey: headerKey || "sk-local",
        baseURL: headerBaseUrl,
      });
      return { model: custom.chat(modelId), provider, modelId };
    }
  }
}
