import { getCurrentStoreContext } from "@/lib/current-store";
import { redirect } from "next/navigation";
import { DiscountForm } from "../../components/discount-form";

export const dynamic = "force-dynamic";

export default async function NewBuyXGetYDiscountPage() {
  const ctx = await getCurrentStoreContext();
  if (!ctx) redirect("/login");

  return <DiscountForm discountType="buy_x_get_y" currencySymbol="Rs" />;
}
