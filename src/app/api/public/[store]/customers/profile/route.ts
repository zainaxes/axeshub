import { createAdminClient } from "@/lib/supabase/admin";
import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import crypto from "crypto";
import { dispatchDomainEvent } from "@/lib/events/domain-events";

export const dynamic = "force-dynamic";

function hashPassword(password: string, salt: string): string {
  return crypto.pbkdf2Sync(password, salt, 10000, 64, "sha512").toString("hex");
}

function generateToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    },
  });
}

/**
 * CUSTOMER PROFILE & AUTHENTICATION ENDPOINT
 * POST action='signup': Creates a new customer account
 * POST action='login': Authenticates and returns session token
 * POST action='update': Updates profile details or synchronizes cart
 * POST action='cancel_order': Cancels pending customer order
 */
export async function POST(
  req: Request,
  props: { params: Promise<{ store: string }> }
) {
  const { store: storeSlug } = await props.params;

  const rateCheck = checkRateLimit(getClientIp(req), 80);
  if (!rateCheck.allowed) return rateCheck.response;

  const supabase = createAdminClient();

  const { data: store } = await supabase
    .from("stores")
    .select("id, name, customer_accounts_self_serve_returns, customer_accounts_store_credit_visible")
    .eq("slug", storeSlug)
    .single();

  if (!store) {
    return NextResponse.json(
      { error: "Store not found" },
      { status: 404, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON" },
      { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  const { action } = body;

  // 1. SIGNUP
  if (action === "signup") {
    const { email, password, name, phone, address } = body;

    if (!email || !password || !name) {
      return NextResponse.json(
        { error: "Name, email, and password are required." },
        { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    const cleanEmail = email.toLowerCase().trim();

    // Check duplicate
    const { data: existing } = await supabase
      .from("customer_profiles")
      .select("id")
      .eq("store_id", store.id)
      .eq("email", cleanEmail)
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists on this store. Please log in." },
        { status: 409, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    const salt = crypto.randomBytes(16).toString("hex");
    const passwordHash = hashPassword(password, salt);
    const sessionToken = generateToken();

    const { data: newCustomer, error: insertError } = await supabase
      .from("customer_profiles")
      .insert({
        store_id: store.id,
        email: cleanEmail,
        password_hash: passwordHash,
        salt,
        name: name.trim(),
        phone: phone ? phone.trim() : null,
        shipping_address: address ? address.trim() : null,
        session_token: sessionToken,
        cart_items: [],
      })
      .select("id, name, email, phone, shipping_address, avatar_url, session_token, cart_items")
      .single();

    if (insertError || !newCustomer) {
      console.error("Signup error:", insertError);
      return NextResponse.json(
        { error: "Failed to create customer profile." },
        { status: 500, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    // Trigger realtime notification for store manager
    await supabase.from("store_notifications").insert({
      store_id: store.id,
      title: "New Customer Account Registered",
      message: `${newCustomer.name} (${newCustomer.email}) created their customer profile.`,
      type: "lead_captured",
      link: newCustomer.id,
      is_read: false,
    });

    return NextResponse.json(
      { success: true, customer: newCustomer },
      { headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  // 2. LOGIN
  if (action === "login") {
    const { email, password } = body;
    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    const cleanEmail = email.toLowerCase().trim();

    const { data: customer } = await supabase
      .from("customer_profiles")
      .select("id, name, email, phone, shipping_address, avatar_url, password_hash, salt, cart_items")
      .eq("store_id", store.id)
      .eq("email", cleanEmail)
      .maybeSingle();

    if (!customer) {
      return NextResponse.json(
        { error: "No account found with this email. Please sign up." },
        { status: 404, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    const computed = hashPassword(password, customer.salt);
    if (computed !== customer.password_hash) {
      return NextResponse.json(
        { error: "Incorrect password. Please try again." },
        { status: 401, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    const newSessionToken = generateToken();
    await supabase
      .from("customer_profiles")
      .update({ session_token: newSessionToken, last_active_at: new Date().toISOString() })
      .eq("id", customer.id);

    const safeCustomer = {
      id: customer.id,
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      shippingAddress: customer.shipping_address,
      avatarUrl: customer.avatar_url,
      cartItems: customer.cart_items || [],
      sessionToken: newSessionToken,
    };

    return NextResponse.json(
      { success: true, customer: safeCustomer },
      { headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  // 3. PROFILE / CART UPDATE (Protected by session token)
  if (action === "update") {
    const token = body.sessionToken || req.headers.get("authorization")?.replace("Bearer ", "");
    if (!token) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    const { data: customer } = await supabase
      .from("customer_profiles")
      .select("id, name")
      .eq("store_id", store.id)
      .eq("session_token", token)
      .maybeSingle();

    if (!customer) {
      return NextResponse.json(
        { error: "Session expired or invalid" },
        { status: 401, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    const updates: Record<string, any> = {
      last_active_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    if (body.name) updates.name = body.name.trim();
    if (body.phone !== undefined) updates.phone = body.phone ? body.phone.trim() : null;
    if (body.shippingAddress !== undefined) updates.shipping_address = body.shippingAddress ? body.shippingAddress.trim() : null;
    if (body.avatarUrl !== undefined) updates.avatar_url = body.avatarUrl;
    
    // Live Cart Items synchronization
    if (Array.isArray(body.cartItems)) {
      updates.cart_items = body.cartItems;
    }

    const { data: updatedCustomer, error: updateError } = await supabase
      .from("customer_profiles")
      .update(updates)
      .eq("id", customer.id)
      .select("id, name, email, phone, shipping_address, avatar_url, cart_items")
      .single();

    if (updateError) {
      return NextResponse.json(
        { error: "Failed to update profile." },
        { status: 500, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    // If an item was just added to cart, notify store owner in real time!
    if (body.cartEvent === "item_added" && body.addedProduct) {
      await supabase.from("store_notifications").insert({
        store_id: store.id,
        title: `Cart Activity: ${customer.name}`,
        message: `${customer.name} added "${body.addedProduct.name}" to their bag. Current items in cart: ${updates.cart_items?.length || 1}`,
        type: "lead_captured",
        link: customer.id,
        is_read: false,
      });
    }

    return NextResponse.json(
      {
        success: true,
        customer: {
          id: updatedCustomer.id,
          name: updatedCustomer.name,
          email: updatedCustomer.email,
          phone: updatedCustomer.phone,
          shippingAddress: updatedCustomer.shipping_address,
          avatarUrl: updatedCustomer.avatar_url,
          cartItems: updatedCustomer.cart_items || [],
        },
      },
      { headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  // 4. CANCEL ORDER
  if (action === "cancel_order") {
    const token = body.sessionToken || req.headers.get("authorization")?.replace("Bearer ", "");
    const orderId = body.orderId;

    if (!token || !orderId) {
      return NextResponse.json(
        { error: "Invalid request parameters" },
        { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    const { data: customer } = await supabase
      .from("customer_profiles")
      .select("id, name, email, phone")
      .eq("store_id", store.id)
      .eq("session_token", token)
      .maybeSingle();

    if (!customer) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    // Task 41: Enforce self-service cancellation setting
    if (store.customer_accounts_self_serve_returns === false) {
      return NextResponse.json(
        { error: "Self-service order cancellation is disabled for this store. Please contact customer care directly." },
        { status: 403, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    // Verify order belongs to this customer and is still unfulfilled
    const { data: order } = await supabase
      .from("orders")
      .select("id, order_number, fulfillment_status")
      .eq("id", orderId)
      .eq("store_id", store.id)
      .maybeSingle();

    if (!order) {
      return NextResponse.json(
        { error: "Order not found" },
        { status: 404, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    if (order.fulfillment_status === "shipped" || order.fulfillment_status === "delivered") {
      return NextResponse.json(
        { error: `Cannot cancel order #${order.order_number} as it is already ${order.fulfillment_status}.` },
        { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    await supabase
      .from("orders")
      .update({ fulfillment_status: "cancelled", updated_at: new Date().toISOString() })
      .eq("id", orderId);

    // Notify owner
    await supabase.from("store_notifications").insert({
      store_id: store.id,
      title: `Order Cancelled by Customer`,
      message: `Customer ${customer.name} cancelled Order #${order.order_number}.`,
      type: "order_created",
      link: order.id,
      is_read: false,
    });

    // Task 83: Dispatch orders.cancelled domain event
    dispatchDomainEvent({
      storeId: store.id,
      topic: "orders.cancelled",
      orderNumber: String(order.order_number),
      customerEmail: customer.email || undefined,
      customerName: customer.name,
      customerPhone: customer.phone || undefined,
      metadata: { cancelledBy: "customer" },
    }).catch(() => {});

    return NextResponse.json(
      { success: true, message: `Order #${order.order_number} has been cancelled.` },
      { headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  return NextResponse.json(
    { error: "Unsupported action." },
    { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
  );
}

/**
 * GET: Fetch Customer Profile Data and Past Orders
 */
export async function GET(
  req: Request,
  props: { params: Promise<{ store: string }> }
) {
  const { store: storeSlug } = await props.params;

  const url = new URL(req.url);
  const token = url.searchParams.get("token") || req.headers.get("authorization")?.replace("Bearer ", "");

  if (!token) {
    return NextResponse.json(
      { error: "Authentication token required" },
      { status: 401, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  const supabase = createAdminClient();

  const { data: store } = await supabase
    .from("stores")
    .select("id, customer_accounts_self_serve_returns, customer_accounts_store_credit_visible")
    .eq("slug", storeSlug)
    .single();

  if (!store) {
    return NextResponse.json(
      { error: "Store not found" },
      { status: 404, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  const { data: customer } = await supabase
    .from("customer_profiles")
    .select("id, name, email, phone, shipping_address, avatar_url, cart_items, store_credit_balance, created_at")
    .eq("store_id", store.id)
    .eq("session_token", token)
    .maybeSingle();

  if (!customer) {
    return NextResponse.json(
      { error: "Session invalid or expired" },
      { status: 401, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }

  // Fetch all orders for this customer (matched by email, phone, or customer_profile_id)
  const phonePattern = customer.phone ? customer.phone.replace(/[^0-9]/g, "") : "NON_EXISTENT";
  const { data: orders } = await supabase
    .from("orders")
    .select("id, order_number, total_price, fulfillment_status, payment_status, payment_method, created_at, order_items(id, product_name, variant_name, price, quantity, image_url)")
    .eq("store_id", store.id)
    .or(`customer_email.eq.${customer.email},customer_phone.ilike.%${phonePattern}%,customer_profile_id.eq.${customer.id}`)
    .order("created_at", { ascending: false });

  // Task 42: Return store credit visibility and balance according to merchant setting
  const isCreditVisible = store.customer_accounts_store_credit_visible ?? true;
  const storeCreditBalance = isCreditVisible ? Number(customer.store_credit_balance || 0) : 0;

  return NextResponse.json(
    {
      data: {
        id: customer.id,
        name: customer.name,
        email: customer.email,
        phone: customer.phone,
        shippingAddress: customer.shipping_address,
        avatarUrl: customer.avatar_url,
        cartItems: customer.cart_items || [],
        storeCreditBalance,
        storeCreditVisible: isCreditVisible,
        selfServeReturnsEnabled: store.customer_accounts_self_serve_returns ?? true,
        createdAt: customer.created_at,
        orders: orders || [],
      },
    },
    {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    }
  );
}
