import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { cookies } from "next/headers";

export interface StoreContext {
  userId: string;
  userEmail: string;
  isSuperAdmin: boolean;
  isManagingStore: boolean;
  storeId: string;
  storeName: string;
  storeSlug: string;
}

export function isSuperAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  const configured = (process.env.SUPERADMIN_EMAILS || process.env.SUPERADMIN_EMAIL || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  // Retain legacy alias strictly for backward compatibility with existing Supabase RLS policies (migration 006)
  const allowed = new Set<string>([
    "admin@axeshub.zainaxes.com",
    "admin@zainaxes.studio",
    ...configured,
  ]);
  return allowed.has(normalized);
}

/**
 * Returns the effective store context for the current request.
 * - For regular clients: returns their assigned store.
 * - For Super Admins:
 *   - If currently managing a specific client store: returns that client's store.
 *   - Otherwise: returns master control state.
 */
export async function getCurrentStoreContext(): Promise<StoreContext | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("store_id")
    .eq("user_id", user.id)
    .maybeSingle();

  const isSuperAdmin = isSuperAdminEmail(user.email);

  if (isSuperAdmin) {
    const cookieStore = await cookies();
    const managedStoreId =
      cookieStore.get("axeshub_managed_store_id")?.value ||
      cookieStore.get("zainaxes_managed_store_id")?.value;

    if (managedStoreId) {
      const adminClient = createAdminClient();
      const { data: store } = await adminClient
        .from("stores")
        .select("id, name, slug")
        .eq("id", managedStoreId)
        .single();

      if (store) {
        return {
          userId: user.id,
          userEmail: user.email || "",
          isSuperAdmin: true,
          isManagingStore: true,
          storeId: store.id,
          storeName: store.name,
          storeSlug: store.slug,
        };
      }
    }

    return {
      userId: user.id,
      userEmail: user.email || "",
      isSuperAdmin: true,
      isManagingStore: false,
      storeId: "",
      storeName: "Master Control Panel",
      storeSlug: "master",
    };
  }

  // Regular client store owner or active store staff member
  let resolvedStoreId = profile?.store_id || null;
  if (!resolvedStoreId) {
    const { data: staffMembership } = await supabase
      .from("store_staff")
      .select("store_id")
      .eq("user_id", user.id)
      .eq("status", "active")
      .limit(1)
      .maybeSingle();
    resolvedStoreId = staffMembership?.store_id || null;
  }

  if (!resolvedStoreId) return null;

  const { data: store } = await supabase
    .from("stores")
    .select("id, name, slug")
    .eq("id", resolvedStoreId)
    .maybeSingle();

  return {
    userId: user.id,
    userEmail: user.email || "",
    isSuperAdmin: false,
    isManagingStore: false,
    storeId: resolvedStoreId,
    storeName: store?.name || "My Store",
    storeSlug: store?.slug || "",
  };
}

/**
 * Returns the appropriate Supabase client:
 * - Admin client for Super Admin (bypasses RLS to manage client stores)
 * - Standard client for store owners (enforces RLS)
 */
export async function getScopedClient(isSuperAdmin: boolean) {
  if (isSuperAdmin) {
    return createAdminClient();
  }
  return await createClient();
}

/**
 * Convenience helper that returns the current store ID and scoped client.
 */
export async function getStoreAndClient() {
  const ctx = await getCurrentStoreContext();
  if (!ctx || !ctx.storeId) {
    throw new Error("No store associated or selected");
  }
  const client = await getScopedClient(ctx.isSuperAdmin);
  return {
    ctx,
    storeId: ctx.storeId,
    client,
    userId: ctx.userId,
    userEmail: ctx.userEmail,
  };
}
