import { NextResponse } from "next/server";
import { getStoreAndClient } from "@/lib/current-store";
import {
  MedusaProductService,
  MedusaCartService,
  MedusaWorkflowService,
  MedusaCart,
} from "@/lib/medusa";

export const dynamic = "force-dynamic";

/**
 * Medusa 2 Core API Router
 * Exposes standard Medusa 2 Storefront and Admin endpoints for open-source headless commerce.
 */

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, x-publishable-api-key, Authorization",
    },
  });
}

export async function GET(
  req: Request,
  props: { params: Promise<{ endpoint: string[] }> }
) {
  const { endpoint } = await props.params;
  const path = endpoint.join("/");
  const url = new URL(req.url);

  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Content-Type": "application/json",
  };

  try {
    // 1. /api/medusa/store/products
    if (path === "store/products") {
      const storeSlug = url.searchParams.get("store") || undefined;
      const categoryId = url.searchParams.get("category_id") || undefined;
      const limit = parseInt(url.searchParams.get("limit") || "20", 10);
      const offset = parseInt(url.searchParams.get("offset") || "0", 10);

      const result = await MedusaProductService.listProducts({
        storeSlug,
        categoryId,
        limit,
        offset,
      });

      return NextResponse.json(
        {
          products: result.products,
          count: result.count,
          offset,
          limit,
        },
        { headers }
      );
    }

    // 2. /api/medusa/store/products/:id
    if (path.startsWith("store/products/")) {
      const idOrHandle = path.replace("store/products/", "");
      const product = await MedusaProductService.getProduct(idOrHandle);
      if (!product) {
        return NextResponse.json({ error: "Product not found" }, { status: 404, headers });
      }
      return NextResponse.json({ product }, { headers });
    }

    // 3. /api/medusa/store/carts/:id
    if (path.startsWith("store/carts/")) {
      const cartId = path.replace("store/carts/", "");
      const cart = await MedusaCartService.getCart(cartId);
      if (!cart) {
        return NextResponse.json({ error: "Cart not found" }, { status: 404, headers });
      }
      return NextResponse.json({ cart }, { headers });
    }

    // 4. /api/medusa/store/regions
    if (path === "store/regions") {
      return NextResponse.json(
        {
          regions: [
            {
              id: "reg_pk",
              name: "Pakistan",
              currency_code: "pkr",
              tax_rate: 0,
              countries: [{ id: "c_pk", iso_2: "pk", display_name: "Pakistan" }],
              payment_providers: [
                { id: "pp_cod", name: "Cash on Delivery (COD)" },
                { id: "pp_jazzcash", name: "JazzCash" },
                { id: "pp_easypaisa", name: "Easypaisa" },
                { id: "pp_bank", name: "Direct Bank Transfer" },
                { id: "pp_whatsapp", name: "Order via WhatsApp" },
              ],
            },
          ],
        },
        { headers }
      );
    }

    // 5. /api/medusa/store/shipping-options
    if (path === "store/shipping-options") {
      return NextResponse.json(
        {
          shipping_options: [
            {
              id: "so_standard",
              name: "Standard Courier Delivery (Trax / TCS / Leopards)",
              amount: 250,
              price_type: "flat_rate",
              free_shipping_threshold: 3000,
            },
            {
              id: "so_express",
              name: "Express Same-Day Delivery",
              amount: 450,
              price_type: "flat_rate",
            },
          ],
        },
        { headers }
      );
    }

    return NextResponse.json({ error: `Endpoint not found: /${path}` }, { status: 404, headers });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500, headers });
  }
}

export async function POST(
  req: Request,
  props: { params: Promise<{ endpoint: string[] }> }
) {
  const { endpoint } = await props.params;
  const path = endpoint.join("/");
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Content-Type": "application/json",
  };

  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  try {
    // 1. POST /api/medusa/store/carts
    if (path === "store/carts") {
      const cart = await MedusaCartService.createCart({
        region_id: (body.region_id as string) || "reg_pk",
        currency_code: (body.currency_code as string) || "pkr",
        sales_channel_id: (body.sales_channel_id as string) || "sc_storefront",
      });
      return NextResponse.json({ cart }, { status: 201, headers });
    }

    // 2. POST /api/medusa/store/carts/:id/line-items
    if (path.match(/^store\/carts\/[^/]+\/line-items$/)) {
      const cartId = path.split("/")[2];
      const productId = String(body.product_id || body.productId || "");
      const variantId = body.variant_id ? String(body.variant_id) : undefined;
      const quantity = Number(body.quantity || 1);
      const customPrice = body.unit_price ? Number(body.unit_price) : undefined;

      const cart = await MedusaCartService.addLineItem(cartId, {
        productId,
        variantId,
        quantity,
        customPrice,
      });

      return NextResponse.json({ cart }, { headers });
    }

    // 3. POST /api/medusa/store/carts/:id/complete (Checkout Workflow)
    if (path.match(/^store\/carts\/[^/]+\/complete$/)) {
      const cartId = path.split("/")[2];
      const cart = await MedusaCartService.getCart(cartId);
      if (!cart) {
        return NextResponse.json({ error: "Cart not found" }, { status: 404, headers });
      }

      // Execute Medusa 2 Order Placement Workflow
      const result = await MedusaWorkflowService.executeOrderPlacementWorkflow({
        cart,
        storeId: String(body.store_id || body.storeId || ""),
        payment: {
          provider: String(body.payment_method || "cod"),
          transactionId: body.transaction_id ? String(body.transaction_id) : undefined,
          notes: body.notes ? String(body.notes) : undefined,
        },
      });

      if (!result.success || !result.order) {
        return NextResponse.json({ error: result.error || "Order placement failed" }, { status: 400, headers });
      }

      return NextResponse.json(
        {
          type: "order",
          order: result.order,
        },
        { status: 200, headers }
      );
    }

    // 4. POST /api/medusa/store/carts/:id/promotions
    if (path.match(/^store\/carts\/[^/]+\/promotions$/)) {
      const cartId = path.split("/")[2];
      const code = String(body.code || "");
      const type = (body.type as "percentage" | "fixed") || "percentage";
      const value = Number(body.value || 0);
      const minOrderAmount = body.min_order_amount ? Number(body.min_order_amount) : undefined;

      const { cart, discountAmount } = await MedusaCartService.applyPromotion(cartId, {
        code,
        type,
        value,
        minOrderAmount,
      });

      return NextResponse.json({ cart, discount_amount: discountAmount }, { headers });
    }

    // 5. POST /api/medusa/admin/products (Authenticated Admin Product Creation)
    if (path === "admin/products") {
      let storeId: string;
      try {
        const ctx = await getStoreAndClient();
        storeId = ctx.storeId;
      } catch {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      const newProduct = await MedusaProductService.createProduct({
        ...(body as Record<string, unknown>),
        store_id: storeId,
      } as never);
      return NextResponse.json({ product: newProduct }, { status: 201 });
    }

    return NextResponse.json({ error: `Method POST not supported for /${path}` }, { status: 404, headers });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500, headers });
  }
}
