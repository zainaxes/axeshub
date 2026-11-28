import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createGroq } from "@ai-sdk/groq";
import type { LanguageModel } from "ai";
import { SIDEKICK_PROVIDERS, type SidekickProviderId } from "./byok";
import {
  resolveThinkingEffortForModel,
  type ThinkingEffort,
} from "./models";

export interface ResolvedByokModel {
  model: LanguageModel;
  provider: SidekickProviderId;
  modelId: string;
  thinkingEffort: ThinkingEffort | null;
  providerOptions?: Record<string, Record<string, any>>;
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

function buildProviderThinkingOptions(
  provider: SidekickProviderId,
  effort: ThinkingEffort | null
): Record<string, Record<string, any>> | undefined {
  if (!effort) return undefined;

  if (provider === "google") {
    const budgets: Record<ThinkingEffort, number> = {
      minimal: 512,
      low: 2048,
      medium: 8192,
      high: 24576,
      maximum: 32768,
    };
    return {
      google: {
        thinkingConfig: {
          thinkingBudget: budgets[effort],
        },
      },
    };
  }

  if (provider === "openai") {
    const mapped =
      effort === "minimal" ? "low" : effort === "maximum" ? "high" : effort;
    return {
      openai: {
        reasoningEffort: mapped,
      },
    };
  }

  if (provider === "anthropic") {
    const budgets: Record<ThinkingEffort, number> = {
      minimal: 1024,
      low: 2048,
      medium: 8192,
      high: 16384,
      maximum: 32000,
    };
    return {
      anthropic: {
        thinking: {
          type: "enabled",
          budgetTokens: budgets[effort],
        },
      },
    };
  }

  if (provider === "groq") {
    return {
      groq: {
        reasoningFormat: "parsed",
      },
    };
  }

  return undefined;
}

export function resolveByokLanguageModel(request: Request): ResolvedByokModel {
  const provider = normalizeProvider(request.headers.get("x-ai-provider"));
  const headerKey = (request.headers.get("x-ai-key") || "").trim();
  const headerModel = (request.headers.get("x-ai-model") || "").trim();
  const headerBaseUrl = (request.headers.get("x-ai-base-url") || "").trim();
  const requestedEffort = request.headers.get("x-ai-thinking-effort");

  const modelId = headerModel || SIDEKICK_PROVIDERS[provider].defaultModel;
  const thinkingEffort = resolveThinkingEffortForModel(
    provider,
    modelId,
    requestedEffort
  );
  const providerOptions = buildProviderThinkingOptions(provider, thinkingEffort);

  switch (provider) {
    case "google": {
      const apiKey = headerKey || process.env.GEMINI_API_KEY || "";
      if (!apiKey) {
        throw new Error(
          "Missing Google Gemini API key. Please add your API key in Settings -> AI Assistant."
        );
      }
      const google = createGoogleGenerativeAI({ apiKey });
      return {
        model: google(modelId),
        provider,
        modelId,
        thinkingEffort,
        providerOptions,
      };
    }

    case "openai": {
      const apiKey = headerKey || process.env.OPENAI_API_KEY || "";
      if (!apiKey) {
        throw new Error(
          "Missing OpenAI API key. Please add your API key in Settings -> AI Assistant."
        );
      }
      const openai = createOpenAI({ apiKey });
      return {
        model: openai(modelId),
        provider,
        modelId,
        thinkingEffort,
        providerOptions,
      };
    }

    case "anthropic": {
      const apiKey = headerKey || process.env.ANTHROPIC_API_KEY || "";
      if (!apiKey) {
        throw new Error(
          "Missing Anthropic API key. Please add your API key in Settings -> AI Assistant."
        );
      }
      const anthropic = createAnthropic({ apiKey });
      return {
        model: anthropic(modelId),
        provider,
        modelId,
        thinkingEffort,
        providerOptions,
      };
    }

    case "groq": {
      const apiKey = headerKey || process.env.GROQ_API_KEY || "";
      if (!apiKey) {
        throw new Error(
          "Missing Groq API key. Please add your API key in Settings -> AI Assistant."
        );
      }
      const groq = createGroq({ apiKey });
      return {
        model: groq(modelId),
        provider,
        modelId,
        thinkingEffort,
        providerOptions,
      };
    }

    case "custom": {
      if (!headerBaseUrl) {
        throw new Error(
          "Missing Base URL for Custom OpenAI-Compatible provider. Please configure it in Settings -> AI Assistant."
        );
      }
      const custom = createOpenAI({
        apiKey: headerKey || "sk-local",
        baseURL: headerBaseUrl,
      });
      return {
        model: custom.chat(modelId),
        provider,
        modelId,
        thinkingEffort,
        providerOptions,
      };
    }
  }
}
