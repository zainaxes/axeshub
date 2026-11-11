import { NextResponse } from "next/server";
import { getStoreAndClient } from "@/lib/current-store";
import {
  createAxesAutomation,
  deleteAxesAutomation,
  listAxesAutomations,
  updateAxesAutomation,
} from "@/lib/axes-agent/store-sync";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { storeId, client } = await getStoreAndClient();
    const automations = await listAxesAutomations(client, storeId);
    return NextResponse.json({ success: true, automations });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load automations";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const { storeId, client } = await getStoreAndClient();
    const body = await req.json();
    if (!body.name || !body.prompt) {
      return NextResponse.json(
        { success: false, error: "Automation name and prompt are required." },
        { status: 400 }
      );
    }
    const automation = await createAxesAutomation(client, storeId, {
      name: body.name,
      prompt: body.prompt,
      triggerType: body.triggerType || "manual",
      scheduleCron: body.scheduleCron,
      eventName: body.eventName,
      mode: body.mode || "turbo",
    });
    return NextResponse.json({ success: true, automation });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create automation";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}

export async function PATCH(req: Request) {
  try {
    const { storeId, client } = await getStoreAndClient();
    const body = await req.json();
    await updateAxesAutomation(client, storeId, String(body.id), {
      isEnabled: body.isEnabled,
      lastRunAt: body.lastRunAt,
      lastStatus: body.lastStatus,
      lastSummary: body.lastSummary,
    });
    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update automation";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { storeId, client } = await getStoreAndClient();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ success: false, error: "ID required." }, { status: 400 });
    }
    await deleteAxesAutomation(client, storeId, id);
    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to delete automation";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
