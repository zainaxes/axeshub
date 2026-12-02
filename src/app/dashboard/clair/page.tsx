import { redirect } from "next/navigation";
import { requireClairOwner } from "@/lib/clair/auth";
import { ClairChat } from "@/components/clair/ClairChat";

export const dynamic = "force-dynamic";

export default async function ClairPage() {
  const auth = await requireClairOwner();
  if (!auth.authorized) {
    redirect("/dashboard");
  }

  return <ClairChat />;
}
