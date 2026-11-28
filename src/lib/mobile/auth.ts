import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentStoreContext, isSuperAdminEmail } from "@/lib/current-store";

const DEFAULT_SUPABASE_URL = "https://qdfresnjlausbeqsjyez.supabase.co";
const DEFAULT_SUPABASE_ANON_KEY = "sb_publishable_X4wMZ-S1Tq8Z4A9tM6FZTQ_-eXGXoJD";

export interface MobileStoreSummary {
  id: string;
  name: string;
  slug: string;
  currency: string;
  role: "owner" | "staff" | "superadmin";
}

export interface MobileAuthContext {
  userId: string;
  userEmail: string;
  isSuperAdmin: boolean;
  storeId: string;
  storeName: string;
  storeSlug: string;
  currency: string;
  role: "owner" | "staff" | "superadmin";
  availableStores: MobileStoreSummary[];
  client: SupabaseClient<any, "public">;
  accessToken: string | null;
}

/**
 * Resolves and cryptographically verifies merchant/staff identity from either
 * `Authorization: Bearer <supabase_jwt>` (React Native mobile app) or Next.js cookies.
 */
export async function resolveMobileStoreContext(req: Request): Promise<MobileAuthContext | null> {
  const authHeader = req.headers.get("authorization") || "";
  const bearerToken = authHeader.startsWith("Bearer ")
    ? authHeader.slice("Bearer ".length).trim()
    : "";

  const requestedStoreId = req.headers.get("x-store-id")?.trim() || "";

  if (!bearerToken) {
    // Cookie fallback (for web compatibility)
    const webCtx = await getCurrentStoreContext();
    if (!webCtx || !webCtx.storeId) return null;
    const admin = createAdminClient();
    const { data: storeRow } = await admin
      .from("stores")
      .select("id, name, slug, theme_config")
      .eq("id", webCtx.storeId)
      .maybeSingle();

    const tc = (storeRow?.theme_config as Record<string, any>) || {};
    const currency = String(tc.currency || "PKR");

    return {
      userId: webCtx.userId,
      userEmail: webCtx.userEmail,
      isSuperAdmin: webCtx.isSuperAdmin,
      storeId: webCtx.storeId,
      storeName: storeRow?.name || webCtx.storeName,
      storeSlug: storeRow?.slug || webCtx.storeSlug,
      currency,
      role: webCtx.isSuperAdmin ? "superadmin" : "owner",
      availableStores: [
        {
          id: webCtx.storeId,
          name: storeRow?.name || webCtx.storeName,
          slug: storeRow?.slug || webCtx.storeSlug,
          currency,
          role: webCtx.isSuperAdmin ? "superadmin" : "owner",
        },
      ],
      client: admin,
      accessToken: null,
    };
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY;

  const userClient = createSupabaseClient(url, anonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${bearerToken}`,
      },
    },
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  const {
    data: { user },
    error: userErr,
  } = await userClient.auth.getUser(bearerToken);

  if (userErr || !user) return null;

  const admin = createAdminClient();
  const isSuperAdmin = isSuperAdminEmail(user.email);
  const availableStores: MobileStoreSummary[] = [];

  if (isSuperAdmin) {
    const { data: allStores } = await admin
      .from("stores")
      .select("id, name, slug, theme_config")
      .order("created_at", { ascending: false })
      .limit(100);

    for (const s of allStores || []) {
      const tc = (s.theme_config as Record<string, any>) || {};
      availableStores.push({
        id: s.id,
        name: s.name,
        slug: s.slug,
        currency: String(tc.currency || "PKR"),
        role: "superadmin",
      });
    }
  } else {
    // 1. Owned store via profiles
    const { data: profile } = await admin
      .from("profiles")
      .select("store_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (profile?.store_id) {
      const { data: ownedStore } = await admin
        .from("stores")
        .select("id, name, slug, theme_config")
        .eq("id", profile.store_id)
        .maybeSingle();
      if (ownedStore) {
        const tc = (ownedStore.theme_config as Record<string, any>) || {};
        availableStores.push({
          id: ownedStore.id,
          name: ownedStore.name,
          slug: ownedStore.slug,
          currency: String(tc.currency || "PKR"),
          role: "owner",
        });
      }
    }

    // 2. Staff memberships via store_staff
    const { data: staffRows } = await admin
      .from("store_staff")
      .select("store_id, stores(id, name, slug, theme_config)")
      .eq("user_id", user.id)
      .eq("status", "active");

    for (const row of (staffRows || []) as Array<{ store_id: string; stores: any }>) {
      const st = row.stores;
      if (st && !availableStores.some((s) => s.id === st.id)) {
        const tc = (st.theme_config as Record<string, any>) || {};
        availableStores.push({
          id: st.id,
          name: st.name,
          slug: st.slug,
          currency: String(tc.currency || "PKR"),
          role: "staff",
        });
      }
    }
  }

  if (availableStores.length === 0) {
    return null;
  }

  const selected =
    (requestedStoreId && availableStores.find((s) => s.id === requestedStoreId)) ||
    availableStores[0];

  return {
    userId: user.id,
    userEmail: user.email || "",
    isSuperAdmin,
    storeId: selected.id,
    storeName: selected.name,
    storeSlug: selected.slug,
    currency: selected.currency || "PKR",
    role: selected.role,
    availableStores,
    client: isSuperAdmin ? admin : userClient,
    accessToken: bearerToken,
  };
}
