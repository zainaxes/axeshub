import { redirect } from "next/navigation";

export default function LegacyZedSettingsRedirect() {
  redirect("/dashboard/axes-agent/settings");
}
