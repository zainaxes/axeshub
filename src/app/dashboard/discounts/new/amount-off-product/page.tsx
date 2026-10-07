import { getCurrentStoreContext } from "@/lib/current-store";
import { redirect } from "next/navigation";
import { DiscountForm } from "../../components/discount-form";

export const dynamic = "force-dynamic";

export default async function NewAmountOffProductDiscountPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");

  return <DiscountForm discountType="amount_off_product" currencySymbol="Rs" />;
}
