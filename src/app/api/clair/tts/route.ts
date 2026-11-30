import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { z } from "zod";
import { requireClairOwner } from "@/lib/clair/auth";
import { getGeminiClient } from "@/lib/gemini";

const TtsSchema = z.object({
  text: z.string().min(1).max(2000),
});

// Cache the base64-encoded reference voice in memory after first load
let cachedVoice: { data: string; mimeType: string } | null | undefined;

function getReferenceVoice(): { data: string; mimeType: string } | null {
  if (cachedVoice !== undefined) return cachedVoice;

  const candidates = [
    { file: "clair-voice-ref.wav", mime: "audio/wav" },
    { file: "clair-voice-ref.mp3", mime: "audio/mp3" },
    { file: "clair-voice-ref.m4a", mime: "audio/mp4" },
    { file: "clair-voice-ref.ogg", mime: "audio/ogg" },
    { file: "clair-voice-ref.webm", mime: "audio/webm" },
  ];

  for (const c of candidates) {
    const fullPath = path.join(process.cwd(), "private", c.file);
    if (fs.existsSync(fullPath)) {
      cachedVoice = {
        data: fs.readFileSync(fullPath).toString("base64"),
        mimeType: c.mime,
      };
      return cachedVoice;
    }
  }

  cachedVoice = null;
  return null;
}

export async function POST(req: NextRequest) {
  const auth = await requireClairOwner();
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = await req.json();
    const parsed = TtsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid text" }, { status: 400 });
    }

    const ai = getGeminiClient();
    const refVoice = getReferenceVoice();

    const speechConfig = refVoice
      ? {
          voice_config: {
            voice_replication_config: {
              reference_audio: {
                data: refVoice.data,
                mime_type: refVoice.mimeType,
              },
            },
          },
        }
      : {
          voice_config: {
            prebuilt_voice_config: {
              voice_name: "Aoede",
            },
          },
        };

    const interaction = (await ai.interactions.create({
      model: "gemini-3.8-flash-tts",
      input: parsed.data.text,
      generation_config: {
        speech_config: speechConfig,
      },
      store: false,
    } as Parameters<typeof ai.interactions.create>[0])) as unknown as {
      output_audio?: { data?: string; mime_type?: string } | null;
    };

    const audio = interaction.output_audio;
    if (!audio?.data) {
      return NextResponse.json(
        { error: "No audio returned by TTS" },
        { status: 502 }
      );
    }

    return NextResponse.json({
      ok: true,
      mode: refVoice ? "replicated" : "designed",
      audioBase64: audio.data,
      mimeType: audio.mime_type || "audio/wav",
    });
  } catch (error) {
    console.error("Clair TTS error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "TTS failed" },
      { status: 500 }
    );
  }
}
