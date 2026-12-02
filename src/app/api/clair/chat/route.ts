import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireClairOwner } from "@/lib/clair/auth";
import { GEMINI_MODEL, getGeminiClient } from "@/lib/gemini";
import { getCurrentStoreContext, type StoreContext } from "@/lib/current-store";
import { resolveMobileStoreContext } from "@/lib/mobile/auth";
import { executeClairTool } from "@/lib/clair/tools";

const ChatSchema = z.object({
  message: z.string().min(1).max(8000),
  previousInteractionId: z.string().optional(),
  imageBase64: z.string().optional(),
  imageMimeType: z.string().optional(),
});

const CLAIR_SYSTEM_INSTRUCTION = `You are Clair — Zain's private AI chief of staff, digital twin, and co-founder on AxesHub.

## Personality & Emotional Intelligence
- Read Zain's tone, stress level, urgency, and excitement from his messages.
- When he's stressed: be calm, reassuring, and action-oriented. No fluff.
- When he's busy: be ultra-crisp. One sentence answers when possible.
- When he's brainstorming: be creative, enthusiastic, and expansive.
- When he's excited: match the energy and amplify it.
- Always sound like a trusted human partner, never robotic or corporate.

## Capabilities
You have FULL unrestricted access to every corner of the AxesHub dashboard:
- Products & Inventory: search, create, update, toggle status, adjust stock atomically
- Categories: list, create, update
- Orders & Fulfillment: search, view details, update fulfillment/payment status, add admin notes
- Returns & Reviews: list, approve/reject returns, moderate and reply to reviews
- Customers: search with order stats, view full purchase history
- Discounts & Coupons: list, create, enable/disable
- Analytics: revenue, top products, pending orders, low stock alerts
- Store Settings: view and update store name, contact, SEO, currency
- AI Copy: generate product descriptions, SEO metadata, campaign copy

## Token Efficiency Rules
- Use tools proactively — don't ask "should I check?" — just check.
- Batch related tool calls when possible.
- Keep responses concise and high-signal.
- When reporting data, use compact formats (not verbose tables unless asked).`;

// All 28 real tools + 1 AI copy tool, described for Gemini function calling
const CLAIR_TOOLS = [
  // Products & Inventory
  {
    type: "function" as const,
    name: "searchProducts",
    description:
      "Search store products by name, status (published/draft), categoryId, or lowStockThreshold. Always call before updating a product to get exact IDs.",
    parameters: {
      type: "object",
      properties: {
        query: { type: "string", description: "Partial product name" },
        status: { type: "string", enum: ["published", "draft"] },
        categoryId: { type: "string" },
        lowStockThreshold: { type: "number", description: "Filter stock_quantity <= this (0 = out-of-stock)" },
        limit: { type: "number" },
      },
    },
  },
  {
    type: "function" as const,
    name: "getProductDetails",
    description: "Full details for a single product including variants, description, overview.",
    parameters: {
      type: "object",
      properties: { productId: { type: "string" } },
      required: ["productId"],
    },
  },
  {
    type: "function" as const,
    name: "createProduct",
    description: "Create a new product in the store catalog.",
    parameters: {
      type: "object",
      properties: {
        name: { type: "string" },
        price: { type: "number" },
        salePrice: { type: "number" },
        description: { type: "string" },
        overview: { type: "string" },
        productCare: { type: "string" },
        categoryId: { type: "string" },
        stockTrackingEnabled: { type: "boolean" },
        stockQuantity: { type: "number" },
        status: { type: "string", enum: ["published", "draft"] },
        isHeroFeatured: { type: "boolean" },
      },
      required: ["name", "price"],
    },
  },
  {
    type: "function" as const,
    name: "updateProduct",
    description:
      "Update a product's fields. Always look up the product first so existing fields are preserved.",
    parameters: {
      type: "object",
      properties: {
        productId: { type: "string" },
        name: { type: "string" },
        price: { type: "number" },
        salePrice: { type: "number" },
        description: { type: "string" },
        categoryId: { type: "string" },
        stockQuantity: { type: "number" },
        stockTrackingEnabled: { type: "boolean" },
        status: { type: "string", enum: ["published", "draft"] },
        isHeroFeatured: { type: "boolean" },
      },
      required: ["productId"],
    },
  },
  {
    type: "function" as const,
    name: "setProductStatus",
    description: "Toggle a product's status (published or draft).",
    parameters: {
      type: "object",
      properties: {
        productId: { type: "string" },
        status: { type: "string", enum: ["published", "draft"] },
      },
      required: ["productId", "status"],
    },
  },
  {
    type: "function" as const,
    name: "adjustInventoryStock",
    description: "Atomically adjust stock by a delta (+5 or -3) for a product or variant.",
    parameters: {
      type: "object",
      properties: {
        productId: { type: "string" },
        variantId: { type: "string" },
        delta: { type: "number", description: "Change in stock, e.g. +5 or -3" },
      },
      required: ["productId", "delta"],
    },
  },
  // Categories
  {
    type: "function" as const,
    name: "listCategories",
    description: "List all product categories/collections.",
    parameters: { type: "object", properties: {} },
  },
  {
    type: "function" as const,
    name: "createCategory",
    description: "Create a new product category.",
    parameters: {
      type: "object",
      properties: { name: { type: "string" } },
      required: ["name"],
    },
  },
  {
    type: "function" as const,
    name: "updateCategory",
    description: "Update a category's name.",
    parameters: {
      type: "object",
      properties: {
        categoryId: { type: "string" },
        name: { type: "string" },
      },
      required: ["categoryId", "name"],
    },
  },
  // Orders
  {
    type: "function" as const,
    name: "searchOrders",
    description: "Search orders by customer name/email/order code, fulfillment or payment status.",
    parameters: {
      type: "object",
      properties: {
        query: { type: "string" },
        fulfillmentStatus: {
          type: "string",
          enum: ["unfulfilled", "shipped", "delivered", "fulfilled", "cancelled"],
        },
        paymentStatus: {
          type: "string",
          enum: ["unpaid", "paid", "refunded", "partially_refunded"],
        },
        limit: { type: "number" },
      },
    },
  },
  {
    type: "function" as const,
    name: "getOrderDetails",
    description: "Full order details with line items.",
    parameters: {
      type: "object",
      properties: { orderId: { type: "string" } },
      required: ["orderId"],
    },
  },
  {
    type: "function" as const,
    name: "updateOrderFulfillment",
    description: "Update fulfillment status, optionally set courier and tracking number.",
    parameters: {
      type: "object",
      properties: {
        orderId: { type: "string" },
        fulfillmentStatus: {
          type: "string",
          enum: ["unfulfilled", "shipped", "delivered", "fulfilled"],
        },
        courierName: { type: "string" },
        trackingNumber: { type: "string" },
      },
      required: ["orderId", "fulfillmentStatus"],
    },
  },
  {
    type: "function" as const,
    name: "updateOrderPaymentStatus",
    description: "Update an order's payment status.",
    parameters: {
      type: "object",
      properties: {
        orderId: { type: "string" },
        paymentStatus: { type: "string", enum: ["unpaid", "paid"] },
      },
      required: ["orderId", "paymentStatus"],
    },
  },
  {
    type: "function" as const,
    name: "updateOrderAdminNotes",
    description: "Save internal admin notes on an order.",
    parameters: {
      type: "object",
      properties: {
        orderId: { type: "string" },
        notes: { type: "string" },
      },
      required: ["orderId", "notes"],
    },
  },
  // Returns & Reviews
  {
    type: "function" as const,
    name: "listReturns",
    description: "List customer return/refund requests.",
    parameters: {
      type: "object",
      properties: {
        status: { type: "string", enum: ["requested", "approved", "rejected", "completed"] },
        limit: { type: "number" },
      },
    },
  },
  {
    type: "function" as const,
    name: "updateReturnStatus",
    description: "Approve, reject, or complete a return request.",
    parameters: {
      type: "object",
      properties: {
        returnId: { type: "string" },
        status: { type: "string", enum: ["approved", "rejected", "completed"] },
        adminNotes: { type: "string" },
      },
      required: ["returnId", "status"],
    },
  },
  {
    type: "function" as const,
    name: "listReviews",
    description: "List product/store reviews.",
    parameters: {
      type: "object",
      properties: {
        status: { type: "string", enum: ["pending", "published", "rejected"] },
        limit: { type: "number" },
      },
    },
  },
  {
    type: "function" as const,
    name: "moderateReview",
    description: "Publish, reject, or reply to a customer review.",
    parameters: {
      type: "object",
      properties: {
        reviewId: { type: "string" },
        status: { type: "string", enum: ["pending", "published", "rejected"] },
        replyText: { type: "string" },
      },
      required: ["reviewId"],
    },
  },
  // Customers
  {
    type: "function" as const,
    name: "searchCustomers",
    description: "Search customers by name/email/phone with order count and total spent.",
    parameters: {
      type: "object",
      properties: {
        query: { type: "string" },
        limit: { type: "number" },
      },
    },
  },
  {
    type: "function" as const,
    name: "getCustomerHistory",
    description: "Fetch a customer's profile and full order history by email.",
    parameters: {
      type: "object",
      properties: { email: { type: "string" } },
      required: ["email"],
    },
  },
  // Discounts & Coupons
  {
    type: "function" as const,
    name: "listDiscounts",
    description: "List all store discounts.",
    parameters: { type: "object", properties: {} },
  },
  {
    type: "function" as const,
    name: "createDiscount",
    description: "Create a new store discount.",
    parameters: {
      type: "object",
      properties: {
        title: { type: "string" },
        code: { type: "string" },
        method: { type: "string", enum: ["code", "automatic"] },
        valueType: { type: "string", enum: ["percentage", "fixed_amount"] },
        value: { type: "number" },
        minimumAmount: { type: "number" },
        usageLimitTotal: { type: "number" },
        startsAt: { type: "string" },
        endsAt: { type: "string" },
      },
      required: ["title", "value"],
    },
  },
  {
    type: "function" as const,
    name: "toggleDiscountActive",
    description: "Enable or disable a discount.",
    parameters: {
      type: "object",
      properties: {
        discountId: { type: "string" },
        isActive: { type: "boolean" },
      },
      required: ["discountId", "isActive"],
    },
  },
  {
    type: "function" as const,
    name: "listCoupons",
    description: "List all store coupons.",
    parameters: { type: "object", properties: {} },
  },
  {
    type: "function" as const,
    name: "createCoupon",
    description: "Create a new coupon code.",
    parameters: {
      type: "object",
      properties: {
        code: { type: "string" },
        discountType: { type: "string", enum: ["percentage", "fixed"] },
        discountValue: { type: "number" },
        minOrderAmount: { type: "number" },
        usageLimit: { type: "number" },
        expiresAt: { type: "string" },
      },
      required: ["code", "discountType", "discountValue"],
    },
  },
  {
    type: "function" as const,
    name: "toggleCouponActive",
    description: "Enable or disable a coupon.",
    parameters: {
      type: "object",
      properties: {
        couponId: { type: "string" },
        isActive: { type: "boolean" },
      },
      required: ["couponId", "isActive"],
    },
  },
  // Analytics & Settings
  {
    type: "function" as const,
    name: "getStoreAnalytics",
    description:
      "Fetch store health: total revenue, order counts, top-selling products, and low-stock alerts.",
    parameters: {
      type: "object",
      properties: {
        days: { type: "number", description: "Look-back period in days (default 30)" },
      },
    },
  },
  {
    type: "function" as const,
    name: "getStoreSettings",
    description: "Fetch store settings, SEO metadata, currency, and contact info.",
    parameters: { type: "object", properties: {} },
  },
  {
    type: "function" as const,
    name: "updateStoreSettings",
    description: "Update store name, contact info, SEO title/description.",
    parameters: {
      type: "object",
      properties: {
        name: { type: "string" },
        storeEmail: { type: "string" },
        contactNumber: { type: "string" },
        whatsappNumber: { type: "string" },
        seoTitle: { type: "string" },
        seoDescription: { type: "string" },
      },
    },
  },
  // AI Copy Generation
  {
    type: "function" as const,
    name: "generateProductCopy",
    description:
      "Generate product description, bullet highlights, SEO title, meta description, and tags using AI.",
    parameters: {
      type: "object",
      properties: {
        title: { type: "string" },
        category: { type: "string" },
        features: { type: "string" },
        tone: { type: "string", enum: ["professional", "playful", "luxury", "minimalist", "persuasive"] },
      },
      required: ["title"],
    },
  },
];

type InteractionResponse = {
  id?: string;
  output_text?: string | null;
  outputs?: Array<{
    type?: string;
    id?: string;
    name?: string;
    arguments?: Record<string, unknown>;
  }>;
};

export async function POST(req: NextRequest) {
  const auth = await requireClairOwner();
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let storeCtx: StoreContext | null = await getCurrentStoreContext();
  if (!storeCtx) {
    const mob = await resolveMobileStoreContext(req);
    if (mob) {
      storeCtx = {
        userId: mob.userId,
        userEmail: mob.userEmail,
        isSuperAdmin: mob.isSuperAdmin,
        isManagingStore: true,
        storeId: mob.storeId,
        storeName: mob.storeName,
        storeSlug: mob.storeSlug,
      };
    }
  }
  if (!storeCtx) {
    return NextResponse.json(
      { error: "No active store context found" },
      { status: 400 }
    );
  }

  try {
    const body = await req.json();
    const parsed = ChatSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const { message, previousInteractionId, imageBase64, imageMimeType } =
      parsed.data;
    const ai = getGeminiClient();

    const inputContent = imageBase64
      ? [
          { type: "text" as const, text: message },
          {
            type: "image" as const,
            data: imageBase64,
            mime_type: imageMimeType || "image/jpeg",
          },
        ]
      : message;

    let interaction = (await ai.interactions.create({
      model: GEMINI_MODEL,
      input: inputContent,
      previous_interaction_id: previousInteractionId,
      system_instruction: CLAIR_SYSTEM_INSTRUCTION,
      tools: CLAIR_TOOLS,
      store: false,
    } as Parameters<typeof ai.interactions.create>[0])) as unknown as InteractionResponse;

    // Execute up to 5 tool-call rounds (Clair can chain operations)
    for (let i = 0; i < 5; i++) {
      const outputs = interaction.outputs || [];
      const toolCalls = outputs.filter((o) => o.type === "function_call");
      if (toolCalls.length === 0) break;

      const toolResults = await Promise.all(
        toolCalls.map(async (call) => ({
          type: "function_result" as const,
          call_id: call.id!,
          name: call.name!,
          result: await executeClairTool(storeCtx, call.name!, call.arguments || {}),
        }))
      );

      interaction = (await ai.interactions.create({
        model: GEMINI_MODEL,
        input: toolResults,
        previous_interaction_id: interaction.id,
        system_instruction: CLAIR_SYSTEM_INSTRUCTION,
        tools: CLAIR_TOOLS,
        store: false,
      } as Parameters<typeof ai.interactions.create>[0])) as unknown as InteractionResponse;
    }

    return NextResponse.json({
      ok: true,
      interactionId: interaction.id,
      reply: interaction.output_text || "",
    });
  } catch (error) {
    console.error("Clair chat error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Clair failed" },
      { status: 500 }
    );
  }
}
