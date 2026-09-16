import { redirect } from "next/navigation";
import { verifySuperAdmin } from "@/app/dashboard/admin/stores/actions";
import { getStoreErrors } from "./actions";
import { ErrorConsole } from "./error-console";

export const dynamic = "force-dynamic";

export default async function AdminErrorsPage() {
  const { isSuperAdmin } = await verifySuperAdmin();
  if (!isSuperAdmin) {
    redirect("/dashboard");
  }

  const { errors, stats, stores } = await getStoreErrors({
    unresolvedOnly: true,
  });

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <ErrorConsole
        initialErrors={errors}
        initialStats={stats}
        stores={stores}
      />
    </div>
  );
}
