import { createAdminClient } from "@/lib/supabase/admin";
import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { resolvePublicImageUrl } from "@/lib/storage";
import { OrderNotificationService } from "@/lib/notifications/order-notifier";
import { dispatchDomainEvent } from "@/lib/events/domain-events";
import { adjustProductStockAtomic, adjustVariantStockAtomic } from "@/lib/inventory";
import { CheckoutEngine } from "@/lib/commerce/checkout-engine";
import { CurrencyEngine } from "@/lib/commerce/currency";
import { pushAxesNotification } from "@/lib/axes-agent/store-sync";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}

export async function POST(
  req: Request,
  props: { params: Promise<{ store: string }> }
) {
  const { store: storeSlug } = await props.params;

  // Rate limit: 20 order submissions per minute per IP
  const rateCheck = checkRateLimit(getClientIp(req), 20);
  if (!rateCheck.allowed) return rateCheck.response;

  const supabase = createAdminClient();

  // Resolve store
  const { data: store, error: storeErr } = await supabase
    .from("stores")
    .select("id, name, slug, currency, whatsapp_number, theme_config, order_id_prefix, order_id_suffix, auto_fulfill_mode, auto_archive_orders, payment_capture_method")
    .eq("slug", storeSlug)
    .single();

  if (storeErr || !store) {
    return NextResponse.json(
      { error: "Store not found" },
      {
        status: 404,
        headers: { "Access-Control-Allow-Origin": "*" },
      }
    );
  }

  // Fetch active store checkout configuration
  const { data: checkoutConfig } = await supabase
    .from("checkout_configurations")
    .select("*")
    .eq("store_id", store.id)
    .eq("is_active", true)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  // Parse and validate request body
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body" },
      { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  const {
    customerName,
    customerPhone,
    customerEmail,
    shippingAddress,
    city,
    province,
    postalCode,
    orderNotes,
    paymentMethod = "cod",
    couponCode,
    items,
    sessionToken,
    customerProfileId: rawProfileId,
    tipAmount: rawTipAmount,
    paymentReceiptUrl,
    bankAccountSnapshot,
  } = body;

  let customerProfileId: string | null = rawProfileId || null;
  if (!customerProfileId && sessionToken && typeof sessionToken === "string") {
    const { data: custProf } = await supabase
      .from("customer_profiles")
      .select("id")
      .eq("store_id", store.id)
      .eq("session_token", sessionToken.trim())
      .maybeSingle();
    if (custProf) {
      customerProfileId = custProf.id;
    }
  }

  // Task 24: Enforce checkout sign-in requirement
  if (checkoutConfig?.require_signin && !customerProfileId) {
    return NextResponse.json(
      { error: "Customer account sign-in is required before checkout on this store. Please log in or create an account." },
      { status: 401, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  // Task 22: Enforce contact method
  if (checkoutConfig?.contact_method === "email_only" && (!customerEmail || !customerEmail.includes("@"))) {
    return NextResponse.json(
      { error: "A valid customer email address is required for checkout." },
      { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  // Task 25: Enforce customer information controls
  if (!customerName || typeof customerName !== "string" || customerName.trim().length < 2) {
    return NextResponse.json(
      { error: "Please enter a valid customer name" },
      { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  if (checkoutConfig?.name_requirement === "first_and_last_name") {
    const words = customerName.trim().split(/\s+/).filter(Boolean);
    if (words.length < 2) {
      return NextResponse.json(
        { error: "Please enter your full name (both first and last name)." },
        { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }
  }

  const phoneRequired = checkoutConfig?.shipping_phone_behavior !== "dont_include";
  if (phoneRequired && (!customerPhone || typeof customerPhone !== "string" || customerPhone.trim().length < 7)) {
    return NextResponse.json(
      { error: "Please enter a valid phone number" },
      { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  if (!shippingAddress || typeof shippingAddress !== "string" || shippingAddress.trim().length < 4) {
    return NextResponse.json(
      { error: "Please enter a valid delivery address" },
      { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  if (!city || typeof city !== "string" || city.trim().length < 2) {
    return NextResponse.json(
      { error: "Please enter your city" },
      { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  if (!Array.isArray(items) || items.length === 0) {
    return NextResponse.json(
      { error: "Order must contain at least one item" },
      { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  // Task 30: Enforce Add-to-cart inventory / item quantity protection
  if (checkoutConfig?.add_to_cart_limit_enabled) {
    const maxQty = checkoutConfig.max_cart_item_quantity || 10;
    for (const it of items) {
      if (it.quantity > maxQty) {
        return NextResponse.json(
          { error: `Order limit exceeded: maximum allowed quantity is ${maxQty} unit(s) per item.` },
          { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
        );
      }
    }
  }

  // Fetch and validate each product
  const validatedItems = [];
  let subtotal = 0;

  for (const item of items) {
    if (
      !item.productId ||
      typeof item.quantity !== "number" ||
      !Number.isInteger(item.quantity) ||
      item.quantity <= 0
    ) {
      return NextResponse.json(
        { error: "Invalid product or integer quantity in order items" },
        { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    const { data: product, error: prodErr } = await supabase
      .from("products")
      .select("id, name, price, sale_price, stock_quantity, stock_tracking_enabled, status, product_images(storage_path, sort_order)")
      .eq("id", item.productId)
      .eq("store_id", store.id)
      .single();

    if (prodErr || !product) {
      return NextResponse.json(
        { error: "Product not found in store" },
        { status: 404, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    if (product.status !== "published") {
      return NextResponse.json(
        { error: 'Product "' + product.name + '" is not currently available for purchase' },
        { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    // Inventory check
    if (product.stock_tracking_enabled && product.stock_quantity < item.quantity) {
      return NextResponse.json(
        {
          error: 'Sorry, "' + product.name + '" only has ' + product.stock_quantity + ' item(s) left in stock.',
        },
        { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    // Resolve snapshot image
    let imageUrl = null;
    const imgs = product.product_images as Array<{ storage_path: string; sort_order: number }> | null;
    if (imgs && imgs.length > 0) {
      const sorted = [...imgs].sort((a, b) => a.sort_order - b.sort_order);
      imageUrl = resolvePublicImageUrl(sorted[0].storage_path, supabase);
    }

    const unitPrice = product.sale_price !== null ? Number(product.sale_price) : Number(product.price);
    const lineTotal = unitPrice * item.quantity;
    subtotal += lineTotal;

    validatedItems.push({
      productId: product.id,
      variantId: item.variantId || null,
      variantName: item.variantName || null,
      productName: product.name,
      price: unitPrice,
      quantity: item.quantity,
      imageUrl,
      lineTotal,
      stockTrackingEnabled: product.stock_tracking_enabled,
      currentStock: product.stock_quantity,
    });
  }

  // Task 31 & Task 89: Evaluate Checkout Rules Framework
  if (Array.isArray(checkoutConfig?.checkout_rules)) {
    for (const rule of checkoutConfig.checkout_rules as any[]) {
      if (rule.type === "min_order_amount" && rule.value && subtotal < Number(rule.value)) {
        return NextResponse.json(
          { error: `Order does not meet the store minimum checkout amount of Rs. ${Number(rule.value).toLocaleString()}` },
          { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
        );
      }
      if (rule.type === "product_limit" && rule.productId && rule.maxQuantity) {
        const matchingItem = items.find((it: any) => it.productId === rule.productId);
        if (matchingItem && matchingItem.quantity > Number(rule.maxQuantity)) {
          return NextResponse.json(
            { error: `Purchasing limit of ${rule.maxQuantity} unit(s) exceeded for selected promotional item.` },
            { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
          );
        }
      }
    }
  }

  // Coupon Processing
  let discountAmount = 0;
  let appliedCouponCode: string | null = null;
  let isFreeShippingCoupon = false;

  if (couponCode && typeof couponCode === "string" && couponCode.trim()) {
    const cleanCode = couponCode.trim().toUpperCase();
    const { data: coup } = await supabase
      .from("coupons")
      .select("*")
      .eq("store_id", store.id)
      .ilike("code", cleanCode)
      .eq("is_active", true)
      .maybeSingle();

    if (coup) {
      const notExpired = !coup.expires_at || new Date(coup.expires_at).getTime() > Date.now();
      const withinLimit = coup.usage_limit === null || coup.times_used < coup.usage_limit;
      const meetsMin = subtotal >= Number(coup.min_order_amount);

      if (notExpired && withinLimit && meetsMin) {
        appliedCouponCode = coup.code;
        if (coup.discount_type === "percentage") {
          discountAmount = Math.round((subtotal * Number(coup.discount_value)) / 100);
        } else if (coup.discount_type === "fixed") {
          discountAmount = Math.min(subtotal, Number(coup.discount_value));
        } else if (coup.discount_type === "free_shipping") {
          isFreeShippingCoupon = true;
        }

        // Increment usage count
        await supabase
          .from("coupons")
          .update({ times_used: coup.times_used + 1 })
          .eq("id", coup.id);
      }
    } else {
      // Fallback: Check store theme_config.coupons
      const tc = (store.theme_config as any) || {};
      const couponsList: any[] = Array.isArray(tc.coupons) ? tc.coupons : [];
      const tcCoupon = couponsList.find(
        (c) => (c.code || "").trim().toUpperCase() === cleanCode && c.isActive !== false
      );

      if (tcCoupon) {
        const notExpired = !tcCoupon.expiresAt || new Date(tcCoupon.expiresAt).getTime() > Date.now();
        const withinLimit = tcCoupon.usageLimit === null || (tcCoupon.timesUsed || 0) < tcCoupon.usageLimit;
        const meetsMin = subtotal >= Number(tcCoupon.minOrderAmount || 0);

        if (notExpired && withinLimit && meetsMin) {
          appliedCouponCode = (tcCoupon.code || cleanCode).toUpperCase();
          const dVal = Number(tcCoupon.discountValue || 0);
          if (tcCoupon.discountType === "percentage") {
            discountAmount = Math.round((subtotal * dVal) / 100);
          } else if (tcCoupon.discountType === "free_shipping") {
            isFreeShippingCoupon = true;
          } else {
            discountAmount = Math.min(subtotal, dVal);
          }
        }
      }
    }
  }

  // Dynamic Shipping Fee Calculation (configured by store manager in Settings)
  const tc = (store.theme_config as any) || {};
  const shippingConfig = tc.shipping || {
    deliveryFee: 250,
    freeShippingEnabled: true,
    freeShippingThreshold: 3000,
  };

  let shippingFee = Math.max(0, Number(shippingConfig.deliveryFee ?? 250));

  // Check if cart subtotal qualifies for free shipping
  if (
    shippingConfig.freeShippingEnabled &&
    shippingConfig.freeShippingThreshold !== null &&
    shippingConfig.freeShippingThreshold !== undefined
  ) {
    if (subtotal >= Number(shippingConfig.freeShippingThreshold)) {
      shippingFee = 0;
    }
  }

  // Check if applied promo code gave free shipping
  if (isFreeShippingCoupon) {
    shippingFee = 0;
  }

  // Task 27: Tipping Calculation
  let tipAmount = 0;
  if (checkoutConfig?.tipping_enabled && rawTipAmount) {
    const parsedTip = Number(rawTipAmount);
    if (!isNaN(parsedTip) && parsedTip > 0) {
      tipAmount = Math.round(parsedTip * 100) / 100;
    }
  }

  const totalPrice = Math.max(0, subtotal - discountAmount) + shippingFee + tipAmount;

  // Calculate next sequential order number for this store
  const { data: lastOrder } = await supabase
    .from("orders")
    .select("order_number")
    .eq("store_id", store.id)
    .order("order_number", { ascending: false })
    .limit(1)
    .maybeSingle();

  const nextOrderNumber = (lastOrder?.order_number || 1000) + 1;
  const prefix = (store as any).order_id_prefix ?? "#";
  const suffix = (store as any).order_id_suffix ?? "";
  const orderCode = `${prefix}${nextOrderNumber}${suffix}`;

  // Tasks 34, 35, 36: Payment Capture & Manual Payment Semantics
  const storeCurrency =
    ((store as any).currency || tc?.general_settings?.currency || "PKR").toUpperCase();
  const formatStoreAmount = (val: number) =>
    CurrencyEngine.formatMoney(Number(val) || 0, storeCurrency, { showCurrencyCode: true });

  const isManualPayment = ["cod", "bank_deposit", "bank_transfer", "money_order", "custom"].includes(
    paymentMethod.toLowerCase()
  );

  const autoFulfill = (store as any).auto_fulfill_mode || "none";
  let initialFulfillment = "unfulfilled";
  let paymentStatus: string = "unpaid";
  let requiresApproval = false;

  if (isManualPayment) {
    // Payment occurs outside online store; requires manual approval before fulfillment
    paymentStatus = "unpaid";
    requiresApproval = true;
    initialFulfillment = "unfulfilled"; // Manual payment CANNOT be auto-fulfilled
  } else {
    // Public order creation endpoint never marks unverified online payments as paid or auto-fulfilled.
    // Gateway webhook/verification must confirm settlement before transitioning to paid/fulfilled.
    paymentStatus = "pending";
    requiresApproval = true;
    initialFulfillment = "unfulfilled";
  }

  // Execute Atomic Order Placement with Inventory Locks & Idempotency
  const idempotencyHeader = req.headers.get("x-idempotency-key") || req.headers.get("idempotency-key");
  const orderCommitPayload = {
    customerName: customerName.trim(),
    customerPhone: customerPhone ? customerPhone.trim() : null,
    customerEmail: customerEmail?.trim() || null,
    shippingAddress: shippingAddress.trim(),
    city: city.trim(),
    province: province?.trim() || null,
    postalCode: postalCode?.trim() || null,
    orderNotes: orderNotes?.trim() || null,
    subtotal,
    shippingFee,
    discountAmount,
    tipAmount,
    totalPrice,
    paymentMethod,
    paymentStatus,
    fulfillmentStatus: initialFulfillment,
    couponCode: appliedCouponCode,
    customerProfileId: customerProfileId || null,
    requiresApproval,
    manualPaymentApproved: false,
  };

  let newOrder: any = null;

  // 1. Try single-transaction RPC commitment
  const commitResult = await CheckoutEngine.commitOrder(
    supabase,
    store.id,
    null,
    orderCommitPayload,
    validatedItems.map((vi) => ({
      productId: vi.productId,
      variantId: vi.variantId,
      productName: vi.productName,
      variantName: vi.variantName,
      price: vi.price,
      quantity: vi.quantity,
      imageUrl: vi.imageUrl,
      lineTotal: vi.lineTotal,
      stockTrackingEnabled: vi.stockTrackingEnabled,
    })),
    idempotencyHeader || undefined
  );

  if (commitResult.success && commitResult.orderId) {
    newOrder = {
      id: commitResult.orderId,
      order_number: commitResult.orderNumber,
      order_code: commitResult.orderCode,
    };
    // If a payment receipt or bank snapshot was provided, attach it to the order
    if (paymentReceiptUrl || bankAccountSnapshot) {
      await supabase
        .from("orders")
        .update({
          payment_receipt_url: paymentReceiptUrl ? String(paymentReceiptUrl).trim() : null,
          payment_receipt_uploaded_at: paymentReceiptUrl ? new Date().toISOString() : null,
          bank_account_snapshot: bankAccountSnapshot && typeof bankAccountSnapshot === "object" ? bankAccountSnapshot : {},
        })
        .eq("id", newOrder.id);
    }
  } else {
    // Fallback: Direct database insert with granular variant stock management
    const { data: insertedOrder, error: orderInsertErr } = await supabase
      .from("orders")
      .insert({
        store_id: store.id,
        order_number: nextOrderNumber,
        order_code: orderCode,
        customer_name: customerName.trim(),
        customer_phone: customerPhone ? customerPhone.trim() : null,
        customer_email: customerEmail?.trim() || null,
        shipping_address: shippingAddress.trim(),
        city: city.trim(),
        province: province?.trim() || null,
        postal_code: postalCode?.trim() || null,
        order_notes: orderNotes?.trim() || null,
        subtotal,
        shipping_fee: shippingFee,
        discount_amount: discountAmount,
        tip_amount: tipAmount,
        total_price: totalPrice,
        payment_method: paymentMethod,
        payment_status: paymentStatus,
        fulfillment_status: initialFulfillment,
        coupon_code: appliedCouponCode,
        customer_profile_id: customerProfileId || null,
        requires_approval_before_fulfillment: requiresApproval,
        manual_payment_approved: false,
        payment_receipt_url: paymentReceiptUrl ? String(paymentReceiptUrl).trim() : null,
        payment_receipt_uploaded_at: paymentReceiptUrl ? new Date().toISOString() : null,
        bank_account_snapshot: bankAccountSnapshot && typeof bankAccountSnapshot === "object" ? bankAccountSnapshot : {},
      })
      .select()
      .single();

    if (orderInsertErr || !insertedOrder) {
      console.error("Order insert error:", orderInsertErr);
      return NextResponse.json(
        { error: "Failed to place order. Please check database configuration." },
        { status: 500, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    newOrder = insertedOrder;

    // Insert Order Items
    const itemsToInsert = validatedItems.map((vi) => ({
      order_id: newOrder.id,
      store_id: store.id,
      product_id: vi.productId,
      variant_id: vi.variantId,
      product_name: vi.productName,
      variant_name: vi.variantName,
      price: vi.price,
      quantity: vi.quantity,
      image_url: vi.imageUrl,
      line_total: vi.lineTotal,
    }));

    const { error: itemsInsertErr } = await supabase.from("order_items").insert(itemsToInsert);
    if (itemsInsertErr) {
      console.error("Order items insert error:", itemsInsertErr);
    }

    // Decrement Variant or Product Stock atomically
    for (const vi of validatedItems) {
      if (vi.variantId) {
        await adjustVariantStockAtomic(supabase, vi.variantId, -vi.quantity);
      } else if (vi.stockTrackingEnabled && vi.productId) {
        await adjustProductStockAtomic(supabase, vi.productId, -vi.quantity);
      }
    }
  }

  // Mark any abandoned checkouts for this customer as recovered
  await supabase
    .from("abandoned_checkouts")
    .update({ recovered: true })
    .eq("store_id", store.id)
    .eq("customer_phone", customerPhone.trim())
    .eq("recovered", false);

  // Clear customer cart in profile if customer profile is linked
  if (customerProfileId) {
    await supabase
      .from("customer_profiles")
      .update({ cart_items: [] })
      .eq("id", customerProfileId);
  }

  // 1. Prepare comprehensive notification payload for Axes Hub Dashboard
  const itemsSummaryText = validatedItems
    .map((item, idx) => `${idx + 1}. ${item.productName}${item.variantName ? ` (${item.variantName})` : ""} x ${item.quantity} = ${formatStoreAmount(item.lineTotal)}`)
    .join("\n");

  const comprehensiveNotificationMessage = `New Order Placed: ${orderCode}
Customer: ${customerName.trim()}
Phone: ${customerPhone.trim()}
Email: ${customerEmail?.trim() || "Not provided"}
Address: ${shippingAddress.trim()}, ${city.trim()}${province ? `, ${province.trim()}` : ""}
Payment Method: ${paymentMethod}
Subtotal: ${formatStoreAmount(subtotal)} | Shipping: ${formatStoreAmount(shippingFee)} | Discount: ${formatStoreAmount(discountAmount)}
Total Amount: ${formatStoreAmount(totalPrice)}

Ordered Products:
${itemsSummaryText}`;

  // Insert notification for store owner
  await supabase.from("store_notifications").insert({
    store_id: store.id,
    title: `⚡ New Order ${orderCode} Received (${formatStoreAmount(totalPrice)})`,
    message: comprehensiveNotificationMessage,
    type: "order_created",
    link: newOrder.id,
    is_read: false,
  });

  // Also broadcast strictly on this store's isolated realtime channel
  try {
    const channel = supabase.channel(`store-orders-${store.id}`);
    await channel.send({
      type: "broadcast",
      event: "ORDER_CREATED",
      payload: {
        id: newOrder.order_code,
        storeId: store.id,
        storeSlug: store.slug,
        storeName: store.name,
        currency: storeCurrency,
        client: {
          name: customerName.trim(),
          business: store.name,
          whatsapp: customerPhone.trim(),
          email: customerEmail?.trim() || "",
          address: `${shippingAddress.trim()}, ${city.trim()}`,
        },
        purchase: {
          plan: store.name,
          currency: storeCurrency,
          amountDueToday: totalPrice,
          deliveryOptionId: "standard",
          paymentMethod: paymentMethod,
          itemsCount: validatedItems.length,
          items: validatedItems.map(it => ({
            name: it.productName,
            size: it.variantName || "M",
            quantity: it.quantity,
            price: it.price,
            lineTotal: it.lineTotal,
            image: it.imageUrl
          }))
        },
        status: isManualPayment ? "Pending Payment" : "Awaiting Gateway Confirmation",
        createdAt: newOrder.created_at,
      },
    });
  } catch (realtimeErr) {
    console.warn("Realtime order broadcast notice:", realtimeErr);
  }

  // Zero-Cost Multi-Channel Notifications ($0 Forever)
  const notificationPayload = {
    orderNumber: String(newOrder.order_code),
    customerName: String(customerName.trim()),
    customerPhone: String(customerPhone.trim()),
    customerEmail: customerEmail?.trim() || undefined,
    shippingAddress: String(shippingAddress.trim()),
    city: String(city.trim()),
    items: validatedItems.map((it) => ({
      productName: it.productName,
      quantity: it.quantity,
      price: it.price,
      variantName: it.variantName || undefined,
    })),
    subtotal: Number(subtotal),
    shippingFee: Number(shippingFee),
    discountAmount: Number(discountAmount),
    totalPrice: Number(totalPrice),
    paymentMethod: String(paymentMethod),
    storeName: String(store.name),
  };

  // 0. If payment receipt was uploaded, send immediate Axes Agent notification to Store Dashboard
  if (paymentReceiptUrl) {
    pushAxesNotification(supabase, store.id, {
      title: `Payment Slip Uploaded: Order ${newOrder.order_code || newOrder.order_number}`,
      message: `Customer ${customerName.trim()} submitted a payment receipt for ${formatStoreAmount(totalPrice)}. Review and verify on the Accounts/Orders screen.`,
      status: "needs_approval",
      actionLink: `/dashboard/orders/${newOrder.id}`,
    }).catch((err) => console.warn("[OrdersAPI] Push payment notification error:", err));
  }

  // 1. Dispatch Telegram push alert to merchant (background, non-blocking)
  OrderNotificationService.sendTelegramAlert(notificationPayload).catch(() => { });

  // 2. Dispatch customer email receipt if provided (background, non-blocking)
  if (customerEmail?.trim()) {
    OrderNotificationService.sendEmailReceipt(notificationPayload).catch(() => { });
  }

  // 3. Dispatch universal domain event to notification pipeline, staff recipients & webhooks (Tasks 83, 84, 85, 86, 93)
  dispatchDomainEvent({
    storeId: store.id,
    topic: "orders.created",
    orderNumber: String(newOrder.order_number),
    orderCode: String(newOrder.order_code),
    customerName: customerName.trim(),
    customerEmail: customerEmail?.trim() || undefined,
    customerPhone: customerPhone ? customerPhone.trim() : undefined,
    shippingAddress: shippingAddress.trim(),
    city: city.trim(),
    totalPrice,
    subtotal,
    shippingFee,
    discountAmount,
    paymentMethod,
    storeName: store.name,
    trackingUrl: `/orders/track?code=${newOrder.order_code}`,
    metadata: {
      channel: "online",
      itemsCount: validatedItems.length,
      autoFulfill,
      paymentStatus,
    },
  }).catch((err) => console.warn("[DomainEvents] Order creation dispatch error:", err));

  // 3. Optional WhatsApp helper link (for voluntary customer support, NOT forced merchant chat clutter)
  const whatsappHelpUrl = OrderNotificationService.generateWhatsAppReceiptUrl(notificationPayload);

  return NextResponse.json(
    {
      success: true,
      message: "Order placed successfully! Track your order status in real time below.",
      notificationMode: "in_app",
      trackingUrl: `/orders/track?code=${newOrder.order_code}`,
      whatsappHelpUrl,
      // Retained for backward-compatibility if client wants an optional 'Chat on WhatsApp' button
      whatsappReceiptUrl: whatsappHelpUrl,
      order: {
        id: newOrder.id,
        orderNumber: newOrder.order_number,
        orderCode: newOrder.order_code,
        customerName: newOrder.customer_name,
        shippingAddress: newOrder.shipping_address,
        city: newOrder.city,
        subtotal: newOrder.subtotal,
        discountAmount: newOrder.discount_amount,
        couponCode: newOrder.coupon_code,
        total: newOrder.total_price,
        status: newOrder.fulfillment_status,
        paymentStatus: newOrder.payment_status,
        createdAt: newOrder.created_at,
        itemsCount: validatedItems.length,
      },
    },
    {
      status: 201,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "no-store",
      },
    }
  );
}
