import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentStoreContext } from "@/lib/current-store";
import { executeApprovedStoreTool } from "@/lib/sidekick/store-tools";

export const dynamic = "force-dynamic";

const ApproveToolSchema = z.object({
  toolName: z.string().min(1),
  args: z.record(z.string(), z.unknown()).default({}),
});

export async function POST(req: Request) {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx || !ctx.storeId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = ApproveToolSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Invalid payload" },
        { status: 400 }
      );
    }

    const result = await executeApprovedStoreTool(
      ctx,
      parsed.data.toolName,
      parsed.data.args
    );

    return NextResponse.json({ success: true, result });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Execution failed";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
