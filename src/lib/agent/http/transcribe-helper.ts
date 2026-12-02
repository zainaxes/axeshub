import type { SupabaseClient } from "@supabase/supabase-js";
import { AgentCredentialVault } from "@/lib/agent/security/vault";
import type { AgentIdentity } from "@/lib/agent/types";

export async function transcribeAudioWithVault(params: {
  identity: AgentIdentity;
  supabase: SupabaseClient;
  audioBytes: Uint8Array;
  fileName: string;
  mimeType: string;
}): Promise<{ text: string; engine: string }> {
  const vault = new AgentCredentialVault(params.supabase);
  const [groqCred, googleCred] = await Promise.all([
    vault.resolveSecretForWorker({ identity: params.identity, providerId: "groq" }),
    vault.resolveSecretForWorker({ identity: params.identity, providerId: "google" }),
  ]);

  if (groqCred?.apiKey) {
    const form = new FormData();
    const copy = new Uint8Array(params.audioBytes.byteLength);
    copy.set(params.audioBytes);
    const blob = new Blob([copy.buffer], { type: params.mimeType || "audio/webm" });
    form.append("file", blob, params.fileName || "recording.webm");
    form.append("model", "whisper-large-v3-turbo");
    form.append("response_format", "json");

    const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${groqCred.apiKey}` },
      body: form,
    });

    if (res.ok) {
      const json = (await res.json()) as { text?: string };
      return { text: (json.text || "").trim(), engine: "whisper-large-v3-turbo" };
    }
  }

  if (googleCred?.apiKey) {
    const base64Audio = Buffer.from(params.audioBytes).toString("base64");
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${googleCred.apiKey}`,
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
                    mimeType: params.mimeType || "audio/webm",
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
      return { text, engine: "gemini-audio" };
    }
  }

  throw new Error(
    "Voice transcription requires a configured Groq or Google Gemini API key in Settings -> AI Credentials."
  );
}
