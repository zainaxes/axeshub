import { NextResponse } from "next/server";
import { getCurrentStoreContext } from "@/lib/current-store";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx || !ctx.storeId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const formData = await req.formData();
    const audio = formData.get("audio");
    if (!(audio instanceof File)) {
      return NextResponse.json({ success: false, error: "No audio recording provided" }, { status: 400 });
    }

    const provider = (req.headers.get("x-ai-provider") || "").trim().toLowerCase();
    const headerKey = (req.headers.get("x-ai-key") || "").trim();

    const groqKey =
      (provider === "groq" && headerKey ? headerKey : "") ||
      process.env.GROQ_API_KEY ||
      "";
    const geminiKey =
      (provider === "google" && headerKey ? headerKey : "") ||
      process.env.GEMINI_API_KEY ||
      "";

    // 1. Prefer Groq Whisper if key is available
    if (groqKey) {
      const whisperForm = new FormData();
      whisperForm.append("file", audio, audio.name || "recording.webm");
      whisperForm.append("model", "whisper-large-v3-turbo");
      whisperForm.append("response_format", "json");

      const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
        method: "POST",
        headers: { Authorization: `Bearer ${groqKey}` },
        body: whisperForm,
      });

      if (res.ok) {
        const json = (await res.json()) as { text?: string };
        return NextResponse.json({
          success: true,
          text: (json.text || "").trim(),
          engine: "whisper-large-v3-turbo",
        });
      }
    }

    // 2. Fallback to Gemini multimodal audio transcription
    if (geminiKey) {
      const bytes = Buffer.from(await audio.arrayBuffer());
      const base64Audio = bytes.toString("base64");
      const mimeType = audio.type || "audio/webm";

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${geminiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: "Transcribe the spoken audio accurately into plain text. Return only the transcription with no commentary.",
                  },
                  {
                    inlineData: {
                      mimeType,
                      data: base64Audio,
                    },
                  },
                ],
              },
            ],
          }),
        }
      );

      if (res.ok) {
        const json = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";
        return NextResponse.json({
          success: true,
          text,
          engine: "gemini-audio",
        });
      }
    }

    return NextResponse.json(
      {
        success: false,
        error:
          "Speech transcription is unavailable. Configure a Google Gemini or Groq API key in AI Settings.",
      },
      { status: 400 }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Transcription failed" },
      { status: 500 }
    );
  }
}
