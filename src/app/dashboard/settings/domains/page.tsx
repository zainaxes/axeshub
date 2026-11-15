import { SettingsNavHeader } from "@/components/settings/settings-nav-header";
import { DomainsManager } from "@/components/settings/domains-manager";

export const metadata = {
  title: "Domains & Worldwide Publishing | Settings",
  description: "Connect custom domains or configure your free .zainaxes.com subdomain to publish your store live.",
};

export default function SettingsDomainsPage() {
  return (
    <div className="space-y-6">
      <SettingsNavHeader
        title="Domains & Worldwide Store Publishing"
        subtitle="Configure your store's live web address worldwide. Connect custom domains or use your free .zainaxes.com subdomain."
      />
      <DomainsManager />
    </div>
  );
}
