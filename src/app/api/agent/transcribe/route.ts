import { NextResponse } from "next/server";
import {
  AgentAuthError,
  getAgentSupabaseClient,
  resolveAgentIdentity,
} from "@/lib/agent/auth/rbac";
import { handleAgentRouteError } from "@/lib/agent/http/responses";
import { transcribeAudioWithVault } from "@/lib/agent/http/transcribe-helper";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const identity = await resolveAgentIdentity(req);
    if (identity.roleMode === "PUBLIC_SHOPPER") {
      throw new AgentAuthError("Forbidden: voice dictation requires dashboard authentication.", 403, "FORBIDDEN");
    }

    const formData = await req.formData();
    const audio = formData.get("audio");
    if (!(audio instanceof File)) {
      return NextResponse.json({ ok: false, error: "No audio recording provided." }, { status: 400 });
    }

    const audioBytes = new Uint8Array(await audio.arrayBuffer());
    const supabase = getAgentSupabaseClient(identity);
    const result = await transcribeAudioWithVault({
      identity,
      supabase,
      audioBytes,
      fileName: audio.name || "recording.webm",
      mimeType: audio.type || "audio/webm",
    });

    return NextResponse.json({
      ok: true,
      text: result.text,
      engine: result.engine,
    });
  } catch (err) {
    return handleAgentRouteError(err);
  }
}
