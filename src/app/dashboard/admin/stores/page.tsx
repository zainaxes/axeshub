import { redirect } from "next/navigation";
import { verifySuperAdmin, getAllStoresWithOwners } from "./actions";
import { StoreManager } from "./store-manager";

export const dynamic = "force-dynamic";

export default async function AdminStoresPage() {
  const { isSuperAdmin } = await verifySuperAdmin();
  if (!isSuperAdmin) {
    redirect("/dashboard");
  }

  const { stores } = await getAllStoresWithOwners();

  return <StoreManager initialStores={stores} />;
}
