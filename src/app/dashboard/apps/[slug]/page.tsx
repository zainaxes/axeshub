import { notFound, redirect } from "next/navigation";
import { getCurrentStoreContext } from "@/lib/current-store";
import { getAppBySlug } from "@/lib/apps/registry";
import { getAppDetailAction } from "../actions";
import { AppDetailView } from "./detail-view";
import type { Metadata } from "next";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const app = getAppBySlug(slug);
  if (!app) return { title: "App Not Found | Axes Hub" };

  return {
    title: `${app.name} — App Market | Axes Hub`,
    description: app.tagline,
  };
}

export const dynamic = "force-dynamic";

export default async function AppDetailPage({ params }: Props) {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const { slug } = await params;
  const detail = await getAppDetailAction(slug);

  if (!detail.app) {
    notFound();
  }

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto">
      <AppDetailView
        app={detail.app}
        installation={detail.installation}
        auditEvents={detail.auditEvents}
      />
    </div>
  );
}
