import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import {
  deleteProduct,
  bulkDeleteProductsAction,
  bulkUpdateProductStatusAction,
} from "@/app/dashboard/products/actions";
import { cancelAndRestockOrder } from "@/app/dashboard/orders/actions";
import { deleteDiscount } from "@/app/dashboard/discounts/actions";
import { deleteCoupon } from "@/app/dashboard/coupons/actions";
import { deleteCategory } from "@/app/dashboard/categories/actions";

export const dynamic = "force-dynamic";

const ExecuteSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("deleteProduct"),
    productId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("bulkDeleteProducts"),
    productIds: z.array(z.string().uuid()).min(1),
  }),
  z.object({
    action: z.literal("bulkUpdateProductStatus"),
    productIds: z.array(z.string().uuid()).min(1),
    status: z.enum(["published", "draft"]),
  }),
  z.object({
    action: z.literal("bulkUpdateProductPrice"),
    updates: z
      .array(
        z.object({
          productId: z.string().uuid(),
          newPrice: z.number().min(0),
        })
      )
      .min(1),
  }),
  z.object({
    action: z.literal("cancelAndRefundOrder"),
    orderId: z.string().uuid(),
    restock: z.boolean().default(true),
  }),
  z.object({
    action: z.literal("deleteDiscount"),
    discountId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("deleteCoupon"),
    couponId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("deleteCategory"),
    categoryId: z.string().uuid(),
  }),
]);

export async function POST(req: Request) {
  try {
    const ctx = await getCurrentStoreContext();
    if (!ctx || !ctx.storeId) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = ExecuteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Invalid payload" },
        { status: 400 }
      );
    }

    const payload = parsed.data;

    switch (payload.action) {
      case "deleteProduct": {
        const res = await deleteProduct(payload.productId);
        return NextResponse.json(res);
      }
      case "bulkDeleteProducts": {
        const res = await bulkDeleteProductsAction(payload.productIds);
        return NextResponse.json(res);
      }
      case "bulkUpdateProductStatus": {
        const res = await bulkUpdateProductStatusAction(payload.productIds, payload.status);
        return NextResponse.json(res);
      }
      case "bulkUpdateProductPrice": {
        const supabase = await getScopedClient(ctx.isSuperAdmin);
        const results = await Promise.all(
          payload.updates.map((u) =>
            supabase
              .from("products")
              .update({ price: u.newPrice })
              .eq("id", u.productId)
              .eq("store_id", ctx.storeId)
          )
        );
        const failed = results.filter((r) => r.error);
        if (failed.length > 0) {
          return NextResponse.json(
            { success: false, error: failed[0].error?.message || "Partial update failure" },
            { status: 500 }
          );
        }
        return NextResponse.json({ success: true, updatedCount: payload.updates.length });
      }
      case "cancelAndRefundOrder": {
        const res = await cancelAndRestockOrder(payload.orderId, payload.restock);
        return NextResponse.json(res);
      }
      case "deleteDiscount": {
        const res = await deleteDiscount(payload.discountId);
        return NextResponse.json(res);
      }
      case "deleteCoupon": {
        const res = await deleteCoupon(payload.couponId);
        return NextResponse.json(res);
      }
      case "deleteCategory": {
        const res = await deleteCategory(payload.categoryId);
        return NextResponse.json(res);
      }
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Execution failed";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
