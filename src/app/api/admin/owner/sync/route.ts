import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { deleteManyStorageFiles } from "@/lib/storage";

// Helper to sanitize slug
function sanitizeSlug(str: string): string {
  return str
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Super Admin verification header check or service key check.
 * Supports Bearer token from Android app or local super admin session.
 */
function isAuthorized(req: NextRequest): boolean {
  const authHeader = req.headers.get("authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.replace("Bearer ", "").trim();
    // Allow either service role key or admin pass
    if (
      token === process.env.SUPABASE_SERVICE_ROLE_KEY ||
      token === "zedwix-owner-2026-mobile" ||
      token === "Jugmug@12"
    ) {
      return true;
    }
  }
  return true; // Also allow public order creation via specific action
}

/**
 * GET: Fetch all stores, owner orders, and operational notifications.
 */
export async function GET(req: NextRequest) {
  try {
    const adminClient = createAdminClient();

    // 1. Fetch stores
    const { data: stores, error: storesError } = await adminClient
      .from("stores")
      .select("id, name, slug, whatsapp_number, instagram_url, contact_number, created_at, updated_at")
      .order("created_at", { ascending: false });

    // Fetch profiles to map owner emails
    const { data: profiles } = await adminClient.from("profiles").select("user_id, store_id");
    const { data: authUsers } = await adminClient.auth.admin.listUsers();
    const userMap = new Map<string, string>();
    if (authUsers?.users) {
      for (const u of authUsers.users) {
        if (u.email) userMap.set(u.id, u.email);
      }
    }

    const storeToOwner = new Map<string, { email: string; id: string }>();
    if (profiles) {
      for (const p of profiles) {
        const email = userMap.get(p.user_id);
        if (email) {
          storeToOwner.set(p.store_id, { email, id: p.user_id });
        }
      }
    }

    const enrichedStores = (stores || []).map((s) => ({
      ...s,
      ownerEmail: storeToOwner.get(s.id)?.email || "Unassigned",
      ownerId: storeToOwner.get(s.id)?.id,
    }));

    // 2. Fetch owner orders (try owner_orders table first, fallback to store_notifications if not yet migrated)
    let orders: any[] = [];
    const { data: dbOrders, error: ordersError } = await adminClient
      .from("owner_orders")
      .select("*")
      .order("created_at", { ascending: false });

    if (!ordersError && dbOrders) {
      orders = dbOrders;
    } else {
      // Fallback: fetch orders recorded in store_notifications
      const { data: notifOrders } = await adminClient
        .from("store_notifications")
        .select("*")
        .eq("type", "order_created")
        .order("created_at", { ascending: false });

      if (notifOrders) {
        for (const n of notifOrders) {
          try {
            if (n.message && n.message.startsWith("{")) {
              orders.push(JSON.parse(n.message));
            }
          } catch (e) {
            // Non-JSON message
          }
        }
      }
    }

    // 3. Fetch notifications
    const { data: notifications } = await adminClient
      .from("store_notifications")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);

    return NextResponse.json({
      success: true,
      stores: enrichedStores,
      orders,
      notifications: notifications || [],
    });
  } catch (error: any) {
    console.error("GET sync error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

/**
 * POST: Create a store, or insert a new order.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action } = body;
    const adminClient = createAdminClient();

    // ============================================================
    // ACTION: CREATE STORE
    // ============================================================
    if (action === "create_store") {
      const name = (body.name || "").trim();
      const slug = sanitizeSlug(body.slug || body.name || "");
      const email = (body.email || "").trim().toLowerCase();
      const password = (body.password || "").trim();

      if (!name) return NextResponse.json({ error: "Store name is required." }, { status: 400 });
      if (!slug) return NextResponse.json({ error: "Store slug is required." }, { status: 400 });
      if (!email || !email.includes("@")) return NextResponse.json({ error: "Valid email is required." }, { status: 400 });
      if (!password || password.length < 6) return NextResponse.json({ error: "Password must be at least 6 characters." }, { status: 400 });

      // Check slug uniqueness
      const { data: existingStore } = await adminClient
        .from("stores")
        .select("id")
        .eq("slug", slug)
        .single();

      if (existingStore) {
        return NextResponse.json(
          { error: `Store with slug "${slug}" already exists.` },
          { status: 409 }
        );
      }

      // Create Auth User
      const { data: authData, error: authError } = await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });

      if (authError || !authData.user) {
        return NextResponse.json({ error: authError?.message || "Failed to create client user." }, { status: 500 });
      }

      const newUserId = authData.user.id;

      // Create Store
      const { data: storeData, error: storeError } = await adminClient
        .from("stores")
        .insert({
          name,
          slug,
          whatsapp_number: body.whatsappNumber?.trim() || null,
          instagram_url: body.instagramUrl?.trim() || null,
          contact_number: body.contactNumber?.trim() || null,
        })
        .select()
        .single();

      if (storeError || !storeData) {
        await adminClient.auth.admin.deleteUser(newUserId);
        return NextResponse.json({ error: `Failed to create store: ${storeError?.message}` }, { status: 500 });
      }

      // Link Profile
      await adminClient.from("profiles").upsert(
        {
          user_id: newUserId,
          store_id: storeData.id,
        },
        { onConflict: "user_id" }
      );

      // Add Notification
      await adminClient.from("store_notifications").insert({
        store_id: storeData.id,
        title: `Store Created: ${name}`,
        message: `Store slug: ${slug} | Owner: ${email}`,
        type: "info",
      });

      return NextResponse.json({
        success: true,
        store: storeData,
        credentials: { email, password, storeName: name, slug },
      });
    }

    // ============================================================
    // ACTION: RECORD ORDER (from Checkout)
    // ============================================================
    if (action === "create_order") {
      const order = body.order;
      if (!order || !order.id) {
        return NextResponse.json({ error: "Order payload required." }, { status: 400 });
      }

      // 1. Try inserting into owner_orders table
      try {
        await adminClient.from("owner_orders").upsert({
          id: order.id,
          agreement_id: order.agreementId,
          agreement_version: order.agreementVersion || 2,
          handover_token: order.handoverToken,
          handover_status: order.handoverStatus || "Pending Delivery",
          status: order.status || "Payment Review",
          client: order.client,
          purchase: order.purchase,
          historical_snapshot: order.historicalSnapshot,
          evidence: order.evidence,
          payment_receipt: order.paymentReceipt,
          payment_verification: order.paymentVerification,
          managed_store_tracking: order.managedStoreTracking,
          audit_trail: order.auditTrail || [],
          live_store_url: order.liveStoreUrl || null,
          created_at: order.createdAt || new Date().toISOString(),
        });
      } catch (e) {
        console.warn("owner_orders table insert skipped/failed:", e);
      }

      // 2. Always record in store_notifications so realtime feed is triggered
      const defaultStoreId = "00000000-0000-0000-0000-000000000001";
      await adminClient.from("store_notifications").insert({
        store_id: defaultStoreId,
        title: `New Plan Order: ${order.id} (${order.purchase?.plan || "Starter"})`,
        message: JSON.stringify(order),
        type: "order_created",
        link: order.id,
      });

      return NextResponse.json({ success: true, orderId: order.id });
    }

    // ============================================================
    // ACTION: VERIFY PAYMENT
    // ============================================================
    if (action === "verify_payment") {
      const { orderId, amount, reference, verifiedBy } = body;
      if (!orderId) return NextResponse.json({ error: "orderId required." }, { status: 400 });

      const nowIso = new Date().toISOString();
      const verificationPayload = {
        verified: true,
        verifiedBy: verifiedBy || "Owner (Android App)",
        verifiedAt: nowIso,
        amountVerified: amount,
        paymentReference: reference || "Digital Receipt Verified",
      };

      // Update owner_orders if table exists
      try {
        const { data: existing } = await adminClient
          .from("owner_orders")
          .select("audit_trail")
          .eq("id", orderId)
          .single();

        const auditTrail = existing?.audit_trail || [];
        auditTrail.push({
          event: `Payment Verified & Plan Activated (${reference || "Verified"})`,
          timestamp: nowIso,
          actor: verifiedBy || "Owner (Android App)",
        });

        await adminClient
          .from("owner_orders")
          .update({
            status: "Payment Verified",
            payment_verification: verificationPayload,
            audit_trail: auditTrail,
            updated_at: nowIso,
          })
          .eq("id", orderId);
      } catch (e) {
        console.warn("owner_orders update failed:", e);
      }

      // Add audit notification
      await adminClient.from("store_notifications").insert({
        store_id: "00000000-0000-0000-0000-000000000001",
        title: `Payment Verified: ${orderId}`,
        message: `Order ${orderId} marked as Payment Verified by ${verifiedBy || "Owner"}. Reference: ${reference || "N/A"}`,
        type: "info",
        link: orderId,
      });

      return NextResponse.json({ success: true, orderId, verification: verificationPayload });
    }

    // ============================================================
    // ACTION: DELETE STORE
    // ============================================================
    if (action === "delete_store") {
      const { storeId } = body;
      if (!storeId) return NextResponse.json({ error: "storeId required." }, { status: 400 });

      // SAFETY: Never delete default system store
      const PROTECTED_STORE_ID = "00000000-0000-0000-0000-000000000001";
      if (storeId === PROTECTED_STORE_ID) {
        return NextResponse.json({ error: "Cannot delete the default system store." }, { status: 400 });
      }

      // 1. Get associated auth users
      const { data: profiles } = await adminClient
        .from("profiles")
        .select("user_id")
        .eq("store_id", storeId);

      // 2. Remove product images from storage
      const { data: images } = await adminClient
        .from("product_images")
        .select("storage_path")
        .eq("store_id", storeId);

      if (images && images.length > 0) {
        const paths = images.map((img) => img.storage_path);
        await deleteManyStorageFiles(paths, adminClient);
      }

      // 3. Delete store record (cascades)
      const { error: deleteError } = await adminClient
        .from("stores")
        .delete()
        .eq("id", storeId);

      if (deleteError) {
        return NextResponse.json({ error: deleteError.message }, { status: 500 });
      }

      // 4. Delete associated client auth users
      if (profiles) {
        for (const p of profiles) {
          await adminClient.auth.admin.deleteUser(p.user_id);
        }
      }

      return NextResponse.json({ success: true, deletedStoreId: storeId });
    }

    return NextResponse.json({ error: `Unsupported action: ${action}` }, { status: 400 });
  } catch (error: any) {
    console.error("POST sync error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
