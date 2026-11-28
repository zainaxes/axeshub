import { redirect } from "next/navigation";
import { verifySuperAdmin } from "@/app/dashboard/admin/stores/actions";
import { loadMobileRemoteConfig } from "@/lib/mobile/remote-config";
import { MobileConfigManager } from "./mobile-config-manager";

export const dynamic = "force-dynamic";

export default async function AdminMobileConfigPage() {
  const { isSuperAdmin } = await verifySuperAdmin();
  if (!isSuperAdmin) {
    redirect("/dashboard");
  }

  const initialConfig = await loadMobileRemoteConfig();
  const r2Configured = Boolean(
    process.env.R2_ACCOUNT_ID && process.env.R2_ACCESS_KEY_ID && process.env.R2_SECRET_ACCESS_KEY
  );

  return <MobileConfigManager initialConfig={initialConfig} r2Configured={r2Configured} />;
}
