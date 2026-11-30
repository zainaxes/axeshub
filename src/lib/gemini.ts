import { GoogleGenAI } from "@google/genai";

export const GEMINI_MODEL = "gemini-4-hydrogen";

export function getGeminiClient(): GoogleGenAI {
  const apiKey =
    process.env.GEMINI_API_KEY || process.env.AXES_PLATFORM_GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error(
      "Missing GEMINI_API_KEY or AXES_PLATFORM_GEMINI_API_KEY environment variable."
    );
  }

  return new GoogleGenAI({ apiKey });
}
