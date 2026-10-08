import { getCurrentStoreContext, getScopedClient } from "@/lib/current-store";
import { redirect } from "next/navigation";
import { SettingsNavHeader } from "@/components/settings/settings-nav-header";
import { GeneralSettingsForm } from "@/components/settings/general-settings-form";
import { StoreGeneralSettings } from "@/lib/settings/types";
import { ensureStoreRolesSeeded } from "@/lib/settings/rbac";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const supabase = await getScopedClient(ctx.isSuperAdmin);

  // Proactively seed default system roles if this is a fresh store
  await ensureStoreRolesSeeded(ctx.storeId);

  const { data: store, error } = await supabase
    .from("stores")
    .select(`
      id,
      name,
      slug,
      legal_business_name,
      business_country_region,
      business_tax_id,
      contact_email,
      phone_number,
      address_street,
      address_city,
      address_state,
      address_postal_code,
      address_country,
      currency,
      backup_region,
      unit_system,
      weight_unit,
      store_timezone,
      order_id_prefix,
      order_id_suffix,
      auto_fulfill_mode,
      auto_archive_orders,
      brand_assets,
      metafields_config,
      plan_tier,
      trial_status,
      trial_ends_at,
      collaborator_code,
      collaborator_access_enabled
    `)
    .eq("id", ctx.storeId)
    .single();

  if (!store || error) {
    return (
      <div className="rounded-xl border border-border bg-card p-8 text-center text-muted-foreground">
        Store settings could not be retrieved. Please verify database connectivity.
      </div>
    );
  }

  const typedStore: StoreGeneralSettings = {
    id: store.id,
    name: store.name || "",
    slug: store.slug || "",
    legal_business_name: store.legal_business_name || null,
    business_country_region: store.business_country_region || "Pakistan",
    business_tax_id: store.business_tax_id || null,
    contact_email: store.contact_email || null,
    phone_number: store.phone_number || null,
    address_street: store.address_street || null,
    address_city: store.address_city || null,
    address_state: store.address_state || null,
    address_postal_code: store.address_postal_code || null,
    address_country: store.address_country || "Pakistan",
    currency: store.currency || "PKR",
    backup_region: store.backup_region || "Pakistan",
    unit_system: (store.unit_system as any) || "metric",
    weight_unit: (store.weight_unit as any) || "kg",
    store_timezone: store.store_timezone || "Asia/Karachi",
    order_id_prefix: store.order_id_prefix ?? "#",
    order_id_suffix: store.order_id_suffix ?? "",
    auto_fulfill_mode: (store.auto_fulfill_mode as any) || "none",
    auto_archive_orders: store.auto_archive_orders ?? true,
    brand_assets: store.brand_assets || {
      logo: null,
      cover: null,
      slogan: "",
      short_description: "",
      colors: { primary: "#10b981", contrast: "#000000" },
    },
    metafields_config: store.metafields_config || [],
    plan_tier: (store.plan_tier as any) || "basic",
    trial_status: (store.trial_status as any) || "active",
    trial_ends_at: store.trial_ends_at || new Date(Date.now() + 14 * 86400000).toISOString(),
    collaborator_code: store.collaborator_code || null,
    collaborator_access_enabled: store.collaborator_access_enabled ?? true,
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
