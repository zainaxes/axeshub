import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { GEMINI_MODEL, getGeminiClient } from "@/lib/gemini";

const RequestSchema = z.object({
  title: z.string().min(1, "Product title is required").max(200),
  category: z.string().max(120).optional(),
  features: z.string().max(2000).optional(),
  tone: z
    .enum(["professional", "playful", "luxury", "minimalist", "persuasive"])
    .optional()
    .default("professional"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = RequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { title, category, features, tone } = parsed.data;
    const ai = getGeminiClient();

    const prompt = [
      `Generate high-converting e-commerce product copy and SEO metadata for the following product:`,
      `- Title: ${title}`,
      category ? `- Category: ${category}` : null,
      features ? `- Key Features / Notes: ${features}` : null,
      `- Desired Tone: ${tone}`,
    ]
      .filter(Boolean)
      .join("\n");

    const interaction = await ai.interactions.create({
      model: GEMINI_MODEL,
      input: prompt,
      system_instruction:
        "You are an expert e-commerce copywriter and SEO strategist. Return concise, accurate, conversion-focused product copy.",
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            description: {
              type: "string",
              description: "2-3 sentence engaging product description.",
            },
            highlights: {
              type: "array",
              items: { type: "string" },
              description: "3 to 5 concise bullet-point product highlights.",
            },
            seoTitle: {
              type: "string",
              description: "SEO-optimized page title (max 60 characters).",
            },
            seoDescription: {
              type: "string",
              description: "SEO meta description (max 155 characters).",
            },
            tags: {
              type: "array",
              items: { type: "string" },
              description: "5 to 8 relevant storefront search tags.",
            },
          },
          required: [
            "description",
            "highlights",
            "seoTitle",
            "seoDescription",
            "tags",
          ],
        },
      },
    });

    const text = interaction.output_text;
    if (!text) {
      return NextResponse.json(
        { error: "Gemini returned an empty response." },
        { status: 502 }
      );
    }

    const data = JSON.parse(text);
    return NextResponse.json({ ok: true, data });
  } catch (error) {
    console.error("Gemini product copy generation failed:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to generate product copy.",
      },
      { status: 500 }
    );
  }
}
