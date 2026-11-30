import { redirect } from "next/navigation";
import { requireClairOwner } from "@/lib/clair/auth";
import { ClairChat } from "@/components/clair/ClairChat";

export default async function ClairPage() {
  const auth = await requireClairOwner();
  if (!auth.authorized) {
    redirect("/dashboard");
  }

  return (
    <div className="mx-auto max-w-4xl p-4 sm:p-6">
      <ClairChat />
    </div>
  );
}
