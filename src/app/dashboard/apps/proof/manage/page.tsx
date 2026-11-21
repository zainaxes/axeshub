import { redirect } from "next/navigation";
import { getCurrentStoreContext, getStoreAndClient } from "@/lib/current-store";
import { AppMarketService } from "@/lib/apps/service";
import { ProofService } from "@/lib/apps/proof/service";
import { ProofView } from "../proof-view";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Proof — Reviews & Testimonials | Axes Hub",
  description: "Manage product reviews, moderation queue, verified purchase checks, and merchant replies.",
};

export const dynamic = "force-dynamic";

export default async function ProofManagePage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");
  if (ctx.isSuperAdmin && !ctx.isManagingStore) redirect("/dashboard/admin/stores");

  const { storeId, client } = await getStoreAndClient();
  const appMarket = new AppMarketService(client);
  const isInstalled = await appMarket.isAppInstalled(storeId, "proof");

  if (!isInstalled) {
    redirect("/dashboard/apps/proof");
  }

  const service = new ProofService(client);
  const [reviews, analytics] = await Promise.all([
    service.getReviews(storeId),
    service.getProofAnalytics(storeId),
  ]);

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto">
      <ProofView
        storeId={storeId}
        initialReviews={reviews}
        initialAnalytics={analytics}
      />
    </div>
  );
}
