import { NextResponse } from "next/server";
import { createProduct } from "@/app/dashboard/products/actions";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const result = await createProduct(body);
    return NextResponse.json(result, { status: result.success ? 200 : 400 });
  } catch (err: any) {
    console.error("POST /api/dashboard/products error:", err);
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to create product." },
      { status: 500 }
    );
  }
}
