import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { redirect } from "next/navigation";
import { SettingsNavHeader } from "@/components/settings/settings-nav-header";
import { GeneralSettingsForm } from "@/components/settings/general-settings-form";
import { StoreGeneralSettings } from "@/lib/settings/types";
import { ensureStoreRolesSeeded } from "@/lib/settings/rbac";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "General Settings",
  description: "Configure store details, brand identity, address, and defaults.",
};

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  // Proactively seed default system roles if this is a fresh store
  try {
    await ensureStoreRolesSeeded(ctx.storeId);
  } catch {
    // Non-fatal if table is unapplied
  }

  const { data: store, error } = await supabase
    .from("stores")
    .select("id, name, slug, whatsapp_number, contact_number, theme_config")
    .eq("id", ctx.storeId)
    .single();

  if (!store || error) {
    return (
      <div className="rounded-xl border border-border bg-card p-8 text-center text-muted-foreground">
        Store settings could not be retrieved. Please verify database connectivity.
      </div>
    );
  }

  const tc = (store.theme_config as any) || {};
  const gs = (tc.general_settings as any) || {};

  const typedStore: StoreGeneralSettings = {
    id: store.id,
    name: store.name || gs.name || "",
    slug: store.slug || "",
    legal_business_name: gs.legal_business_name || null,
    business_country_region: gs.business_country_region || "Pakistan",
    business_tax_id: gs.business_tax_id || null,
    contact_email: gs.contact_email || null,
    phone_number: store.contact_number || store.whatsapp_number || gs.phone_number || null,
    address_street: gs.address_street || null,
    address_city: gs.address_city || null,
    address_state: gs.address_state || null,
    address_postal_code: gs.address_postal_code || null,
    address_country: gs.address_country || "Pakistan",
    currency: gs.currency || "PKR",
    backup_region: gs.backup_region || "Pakistan",
    unit_system: (gs.unit_system as any) || "metric",
    weight_unit: (gs.weight_unit as any) || "kg",
    store_timezone: gs.store_timezone || "Asia/Karachi",
    order_id_prefix: gs.order_id_prefix ?? "#",
    order_id_suffix: gs.order_id_suffix ?? "",
    auto_fulfill_mode: (gs.auto_fulfill_mode as any) || "none",
    auto_archive_orders: gs.auto_archive_orders ?? true,
    brand_assets: gs.brand_assets || {
      logo: null,
      cover: null,
      slogan: "",
      short_description: "",
      colors: { primary: "#111111", contrast: "#000000" },
    },
    metafields_config: gs.metafields_config || [],
    plan_tier: (gs.plan_tier as any) || "basic",
    trial_status: (gs.trial_status as any) || "active",
    trial_ends_at: gs.trial_ends_at || new Date(Date.now() + 14 * 86400000).toISOString(),
    collaborator_code: gs.collaborator_code || null,
    collaborator_access_enabled: gs.collaborator_access_enabled ?? true,
  };

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto">
      <SettingsNavHeader
        title="Store Settings"
        subtitle="Manage business identity, store defaults, order processing, and assets."
      />
      <GeneralSettingsForm store={typedStore} />
    </div>
  );
}
