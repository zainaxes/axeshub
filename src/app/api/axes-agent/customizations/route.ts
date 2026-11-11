import { NextResponse } from "next/server";
import { getStoreAndClient } from "@/lib/current-store";
import {
  deleteAxesCustomization,
  listAxesCustomizations,
  toggleAxesCustomization,
  upsertAxesCustomization,
} from "@/lib/axes-agent/store-sync";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { storeId, client } = await getStoreAndClient();
    const customizations = await listAxesCustomizations(client, storeId);
    return NextResponse.json({ success: true, customizations });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load customizations";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const { storeId, client } = await getStoreAndClient();
    const body = await req.json();
    if (!body.name || !body.kind) {
      return NextResponse.json(
        { success: false, error: "Name and kind are required." },
        { status: 400 }
      );
    }
    const item = await upsertAxesCustomization(client, storeId, {
      id: body.id,
      kind: body.kind,
      name: body.name,
      description: body.description,
      content: body.content,
      configJson: body.configJson,
      isEnabled: body.isEnabled,
    });
    return NextResponse.json({ success: true, item });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save customization";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}

export async function PATCH(req: Request) {
  try {
    const { storeId, client } = await getStoreAndClient();
    const body = await req.json();
    await toggleAxesCustomization(client, storeId, String(body.id), Boolean(body.isEnabled));
    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update customization";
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
    await deleteAxesCustomization(client, storeId, id);
    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to delete customization";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
