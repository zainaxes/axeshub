import { NextResponse } from "next/server";
import { resolveMobileStoreContext } from "@/lib/mobile/auth";
import { enforcePermission } from "@/lib/settings/rbac";
import { createAdminClient } from "@/lib/supabase/admin";
import { deleteManyStorageFiles } from "@/lib/storage";
import { BackupEngine } from "@/lib/connectors/engine";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const ctx = await resolveMobileStoreContext(req);
    if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const [storeRes, staffRes, rolesRes, connectorsRes, backupsRes] = await Promise.all([
      ctx.client
        .from("stores")
        .select("id, name, slug, currency, whatsapp_number, contact_number, plan_tier, theme_config")
        .eq("id", ctx.storeId)
        .single(),
      ctx.client
        .from("store_staff")
        .select("id, email, full_name, status, role_id, created_at")
        .eq("store_id", ctx.storeId),
      ctx.client
        .from("store_roles")
        .select("id, name, description, scope")
        .eq("store_id", ctx.storeId),
      ctx.client
        .from("store_connectors")
        .select("id, provider, account_identifier, status, is_active_destination, last_verified_at")
        .eq("store_id", ctx.storeId),
      ctx.client
        .from("store_backups")
        .select("id, provider, status, total_size_bytes, created_at")
        .eq("store_id", ctx.storeId)
        .order("created_at", { ascending: false })
        .limit(10),
    ]);

    const tc = (storeRes.data?.theme_config as Record<string, any>) || {};

    return NextResponse.json({
      store: {
        id: storeRes.data?.id,
        name: storeRes.data?.name,
        slug: storeRes.data?.slug,
        currency: storeRes.data?.currency || "PKR",
        whatsappNumber: storeRes.data?.whatsapp_number || "",
        contactNumber: storeRes.data?.contact_number || "",
        planTier: storeRes.data?.plan_tier || tc.plan_tier || "basic",
        shippingFee: tc.shipping?.deliveryFee ?? tc.shipping?.flatRate ?? 250,
        freeShippingThreshold: tc.shipping?.freeShippingThreshold ?? 3000,
        codEnabled: tc.checkout_payment?.codEnabled !== false,
        bankDetails: tc.manual_bank_details || null,
        holidayMode: Boolean(tc.holiday_mode),
      },
      staff: staffRes.data || [],
      roles: rolesRes.data || [],
      connectors: connectorsRes.data || [],
      backups: backupsRes.data || [],
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed loading settings" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const ctx = await resolveMobileStoreContext(req);
    if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    if (body.action === "register_push_token") {
      const token = String(body.expoPushToken || body.fcmToken || "").trim();
      if (!token) return NextResponse.json({ error: "Push token required" }, { status: 400 });
      const { data: storeRow } = await ctx.client
        .from("stores")
        .select("theme_config")
        .eq("id", ctx.storeId)
        .single();
      const tc = (storeRow?.theme_config as Record<string, any>) || {};
      const devices: any[] = Array.isArray(tc.mobile_push_devices) ? [...tc.mobile_push_devices] : [];
      const filtered = devices.filter((d) => d.token !== token);
      filtered.unshift({
        token,
        userId: ctx.userId,
        platform: body.platform || "android",
        updatedAt: new Date().toISOString(),
      });
      tc.mobile_push_devices = filtered.slice(0, 25);
      await ctx.client
        .from("stores")
        .update({ theme_config: tc, updated_at: new Date().toISOString() })
        .eq("id", ctx.storeId);
      return NextResponse.json({ success: true });
    }

    if (body.action === "unregister_push_token") {
      const token = String(body.expoPushToken || body.fcmToken || "").trim();
      const { data: storeRow } = await ctx.client
        .from("stores")
        .select("theme_config")
        .eq("id", ctx.storeId)
        .single();
      const tc = (storeRow?.theme_config as Record<string, any>) || {};
      const devices: any[] = Array.isArray(tc.mobile_push_devices) ? tc.mobile_push_devices : [];
      tc.mobile_push_devices = devices.filter((d) => d.token !== token && d.userId !== ctx.userId);
      await ctx.client
        .from("stores")
        .update({ theme_config: tc, updated_at: new Date().toISOString() })
        .eq("id", ctx.storeId);
      return NextResponse.json({ success: true });
    }

    if (body.action === "create_backup") {
      await enforcePermission(ctx.storeId, ctx.userId, "settings.manage_store");
      const engine = new BackupEngine(ctx.client);
      const record = await engine.createBackup({ storeId: ctx.storeId, backupType: "manual" });
      return NextResponse.json({ success: true, backup: record });
    }

    await enforcePermission(ctx.storeId, ctx.userId, "settings.manage_store");

    const { data: storeRow } = await ctx.client
      .from("stores")
      .select("theme_config")
      .eq("id", ctx.storeId)
      .single();
    const tc = (storeRow?.theme_config as Record<string, any>) || {};

    const storeUpdates: Record<string, any> = { updated_at: new Date().toISOString() };
    if (body.name !== undefined && String(body.name).trim()) {
      storeUpdates.name = String(body.name).trim();
    }
    if (body.currency !== undefined) storeUpdates.currency = String(body.currency).trim();
    if (body.whatsappNumber !== undefined) {
      storeUpdates.whatsapp_number = String(body.whatsappNumber).trim() || null;
      storeUpdates.contact_number = String(body.whatsappNumber).trim() || null;
    }

    if (body.shippingFee !== undefined || body.freeShippingThreshold !== undefined) {
      tc.shipping = {
        ...(tc.shipping || {}),
        ...(body.shippingFee !== undefined ? { deliveryFee: Number(body.shippingFee) } : {}),
        ...(body.freeShippingThreshold !== undefined
          ? { freeShippingThreshold: Number(body.freeShippingThreshold) }
          : {}),
      };
    }
    if (body.codEnabled !== undefined) {
      tc.checkout_payment = { ...(tc.checkout_payment || {}), codEnabled: Boolean(body.codEnabled) };
    }
    if (body.holidayMode !== undefined) {
      tc.holiday_mode = Boolean(body.holidayMode);
    }

    storeUpdates.theme_config = tc;

    const { error } = await ctx.client
      .from("stores")
      .update(storeUpdates)
      .eq("id", ctx.storeId);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true });
  } catch (err: any) {
    const status = String(err?.message || "").toLowerCase().includes("access denied") ? 403 : 500;
    return NextResponse.json({ error: err?.message || "Failed updating settings" }, { status });
  }
}

export async function DELETE(req: Request) {
  try {
    const ctx = await resolveMobileStoreContext(req);
    if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (ctx.isSuperAdmin) {
      return NextResponse.json(
        { error: "Super Admin accounts cannot be deleted from mobile settings." },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => null);
    if (String(body?.confirmation || "").trim().toUpperCase() !== "DELETE") {
      return NextResponse.json(
        { error: 'Type "DELETE" to permanently delete your account.' },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: profile } = await admin
      .from("profiles")
      .select("user_id, store_id")
      .eq("user_id", ctx.userId)
      .maybeSingle();

    if (profile?.store_id && profile.store_id === ctx.storeId) {
      const { data: images } = await admin
        .from("product_images")
        .select("storage_path")
        .eq("store_id", ctx.storeId);
      if (images && images.length > 0) {
        const paths = images.map((i: { storage_path: string }) => i.storage_path).filter(Boolean);
        if (paths.length > 0) await deleteManyStorageFiles(paths, admin);
      }
      const { error: storeErr } = await admin.from("stores").delete().eq("id", ctx.storeId);
      if (storeErr) return NextResponse.json({ error: storeErr.message }, { status: 500 });
    } else {
      await admin
        .from("store_staff")
        .delete()
        .eq("user_id", ctx.userId)
        .eq("store_id", ctx.storeId);
    }

    const { error: authErr } = await admin.auth.admin.deleteUser(ctx.userId);
    if (authErr) return NextResponse.json({ error: authErr.message }, { status: 500 });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Account deletion failed" }, { status: 500 });
  }
}
