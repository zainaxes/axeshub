import { NextResponse } from "next/server";
import { updateProduct } from "@/app/dashboard/products/actions";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await props.params;
    const body = await req.json();
    const result = await updateProduct(id, body);
    return NextResponse.json(result, { status: result.success ? 200 : 400 });
  } catch (err: any) {
    console.error("PATCH /api/dashboard/products/[id] error:", err);
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to update product." },
      { status: 500 }
    );
  }
}
