import { NextRequest, NextResponse } from "next/server";
import { lookup } from "node:dns/promises";
import net from "node:net";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getCurrentStoreContext } from "@/lib/current-store";

export const dynamic = "force-dynamic";

interface AiTryOnRequestBody {
  userImage: string;
  productImageUrl: string;
  productName: string;
  category?: string;
  provider?: "gemini" | "openai" | "anthropic" | "huggingface" | "auto";
  customApiKey?: string;
}

function isPrivateIp(ip: string): boolean {
  const normalized = ip.replace(/^::ffff:/i, "");
  if (net.isIPv4(normalized)) {
    const [a, b] = normalized.split(".").map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    );
  }
  if (net.isIPv6(normalized)) {
    const low = normalized.toLowerCase();
    return low === "::1" || low.startsWith("fc") || low.startsWith("fd") || low.startsWith("fe80");
  }
  return true;
}

function parseDataUrl(input: string): { mimeType: string; data: string } | null {
  const m = /^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/.exec(input.trim());
  if (!m) return null;
  return { mimeType: m[1], data: m[2] };
}

async function fetchPublicImageAsBase64(
  urlStr: string
): Promise<{ mimeType: string; data: string } | null> {
  const parsedData = parseDataUrl(urlStr);
  if (parsedData) return parsedData;

  let parsed: URL;
  try {
    parsed = new URL(urlStr);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") return null;
  if (net.isIP(parsed.hostname) && isPrivateIp(parsed.hostname)) return null;

  const records = await lookup(parsed.hostname, { all: true }).catch(() => []);
  if (!records.length || records.some((r) => isPrivateIp(r.address))) return null;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(parsed.toString(), {
      redirect: "error",
      signal: ctrl.signal,
    });
    if (!res.ok) return null;
    const ct = (res.headers.get("content-type") || "image/jpeg").split(";")[0].trim();
    if (!ct.startsWith("image/")) return null;
    const ab = await res.arrayBuffer();
    if (ab.byteLength > 8 * 1024 * 1024) return null;
    return { mimeType: ct, data: Buffer.from(ab).toString("base64") };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * AI Photorealistic Virtual Fitting Room API
 * Passes both shopper photo and product reference image to supporting providers.
 */
export async function POST(request: NextRequest) {
  const rateCheck = checkRateLimit(getClientIp(request), 10);
  if (!rateCheck.allowed) return rateCheck.response;

  try {
    const body: AiTryOnRequestBody = await request.json();
    const {
      userImage,
      productImageUrl,
      productName,
      category = "fashion item",
      provider = "auto",
      customApiKey,
    } = body;

    if (!userImage || !productImageUrl) {
      return NextResponse.json(
        { error: "Both user snapshot and product image are required." },
        { status: 400 }
      );
    }

    const headerKey = request.headers.get("x-api-key") || "";
    const activeKey = customApiKey || headerKey;
    if (!activeKey) {
      const ctx = await getCurrentStoreContext();
      if (!ctx) {
        return NextResponse.json(
          { error: "Authentication or a personal API key is required for AI Try-On." },
          { status: 401 }
        );
      }
    }

    const geminiKey =
      (provider === "gemini" ? activeKey : null) ||
      (activeKey && (activeKey.startsWith("AIza") || activeKey.length > 30) ? activeKey : null) ||
      process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_API_KEY;

    const openaiKey =
      (provider === "openai" ? activeKey : null) ||
      (activeKey && activeKey.startsWith("sk-") ? activeKey : null) ||
      process.env.OPENAI_API_KEY;

    const hfToken =
      (provider === "huggingface" ? activeKey : null) ||
      (activeKey && activeKey.startsWith("hf_") ? activeKey : null) ||
      process.env.HF_TOKEN ||
      process.env.HUGGINGFACE_TOKEN;

    if (geminiKey && (provider === "gemini" || provider === "auto")) {
      const userInline = parseDataUrl(userImage);
      const productInline = await fetchPublicImageAsBase64(productImageUrl);

      if (userInline && productInline) {
        const prompt = `Photorealistic virtual try-on: Dress or fit the exact product shown in the second image (${productName}, category: ${category}) onto the exact person in the first photo while preserving the person's identity, pose, lighting, and background naturally.`;
        for (const model of ["gemini-2.5-flash-image", "gemini-2.0-flash-exp-image-generation"]) {
          try {
            const res = await fetch(
              `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`,
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  contents: [
                    {
                      parts: [
                        { text: prompt },
                        { inlineData: { mimeType: userInline.mimeType, data: userInline.data } },
                        { inlineData: { mimeType: productInline.mimeType, data: productInline.data } },
                      ],
                    },
                  ],
                  generationConfig: {
                    responseModalities: ["IMAGE", "TEXT"],
                  },
                }),
              }
            );
            if (res.ok) {
              const data = await res.json();
              const parts: any[] = data?.candidates?.[0]?.content?.parts || [];
              const imgPart = parts.find((p) => p?.inlineData?.data);
              if (imgPart) {
                return NextResponse.json({
                  success: true,
                  provider: `Google Gemini (${model})`,
                  imageUrl: `data:${imgPart.inlineData.mimeType || "image/png"};base64,${imgPart.inlineData.data}`,
                });
              }
            }
          } catch (err: any) {
            console.warn(`Gemini ${model} try-on attempt failed:`, err?.message);
          }
        }
      }
    }

    if (hfToken && (provider === "huggingface" || provider === "auto")) {
      try {
        const hfRes = await fetch("https://api-inference.huggingface.co/models/yisol/IDM-VTON", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${hfToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            inputs: {
              background: userImage,
              garment: productImageUrl,
            },
          }),
        });

        if (hfRes.ok) {
          const buffer = await hfRes.arrayBuffer();
          const base64 = Buffer.from(buffer).toString("base64");
          return NextResponse.json({
            success: true,
            provider: "Hugging Face (IDM-VTON)",
            imageUrl: `data:image/jpeg;base64,${base64}`,
          });
        }
      } catch (hfErr: any) {
        console.warn("HuggingFace attempt failed:", hfErr?.message);
      }
    }

    if (openaiKey && (provider === "openai" || provider === "auto")) {
      return NextResponse.json(
        {
          success: false,
          error:
            "OpenAI image-only fallback without reference garment composition is disabled. Provide a Gemini or Hugging Face key for image-conditioned Virtual Try-On.",
        },
        { status: 422 }
      );
    }

    return NextResponse.json({
      success: false,
      needsApiKey: true,
      message:
        "Provide a Google Gemini (Gemini 2.5 Flash Image) or Hugging Face (IDM-VTON) API key to generate image-conditioned Virtual Try-On.",
      supportedProviders: [
        {
          id: "gemini",
          name: "Google Gemini (Image Conditioning)",
          free: true,
          docsUrl: "https://aistudio.google.com/app/apikey",
        },
        {
          id: "huggingface",
          name: "Hugging Face (IDM-VTON)",
          free: true,
          docsUrl: "https://huggingface.co/settings/tokens",
        },
      ],
    });
  } catch (error: any) {
    console.error("AI Try-On error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to generate AI try-on." },
      { status: 500 }
    );
  }
}
