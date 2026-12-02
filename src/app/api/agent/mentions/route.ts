import { NextResponse } from "next/server";
import {
  AgentAuthError,
  getAgentSupabaseClient,
  resolveAgentIdentity,
} from "@/lib/agent/auth/rbac";
import { handleAgentRouteError } from "@/lib/agent/http/responses";

export const dynamic = "force-dynamic";

export interface MentionItem {
  kind: "product" | "order" | "category" | "customer" | "store";
  id: string;
  label: string;
  subtitle: string;
}

export async function GET(req: Request) {
  try {
    const identity = await resolveAgentIdentity(req);
    if (identity.roleMode === "PUBLIC_SHOPPER") {
      throw new AgentAuthError("Forbidden: mentions search requires dashboard session.", 403, "FORBIDDEN");
    }

    const supabase = getAgentSupabaseClient(identity);
    const url = new URL(req.url);
    const q = (url.searchParams.get("q") || "").trim();
    const kindFilter = url.searchParams.get("kind")?.trim() || null;

    const results: MentionItem[] = [];
    const safeLike = `%${q.replace(/[%_]/g, "")}%`;

    if (identity.storeId) {
      const queries: Array<Promise<void>> = [];

      if (!kindFilter || kindFilter === "product") {
        queries.push(
          (async () => {
            let qry = supabase
              .from("products")
              .select("id, name, price, stock_quantity, status")
              .eq("store_id", identity.storeId!)
              .limit(5);
            if (q) qry = qry.ilike("name", safeLike);
            const { data } = await qry;
            for (const row of data || []) {
              results.push({
                kind: "product",
                id: String(row.id),
                label: String(row.name),
                subtitle: `${row.status} · stock ${row.stock_quantity ?? 0}`,
              });
            }
          })()
        );
      }

      if (!kindFilter || kindFilter === "order") {
        queries.push(
          (async () => {
            let qry = supabase
              .from("orders")
              .select("id, order_number, order_code, customer_name, total_price, fulfillment_status")
              .eq("store_id", identity.storeId!)
              .order("created_at", { ascending: false })
              .limit(5);
            if (q) {
              qry = qry.or(`order_code.ilike.${safeLike},customer_name.ilike.${safeLike}`);
            }
            const { data } = await qry;
            for (const row of data || []) {
              results.push({
                kind: "order",
                id: String(row.id),
                label: String(row.order_code || `#${row.order_number || String(row.id).slice(0, 6)}`),
                subtitle: `${row.customer_name || "Guest"} · ${row.fulfillment_status}`,
              });
            }
          })()
        );
      }

      if (!kindFilter || kindFilter === "category") {
        queries.push(
          (async () => {
            let qry = supabase
              .from("categories")
              .select("id, name")
              .eq("store_id", identity.storeId!)
              .limit(5);
            if (q) qry = qry.ilike("name", safeLike);
            const { data } = await qry;
            for (const row of data || []) {
              results.push({
                kind: "category",
                id: String(row.id),
                label: String(row.name),
                subtitle: "Category",
              });
            }
          })()
        );
      }

      if (!kindFilter || kindFilter === "customer") {
        queries.push(
          (async () => {
            let qry = supabase
              .from("customer_profiles")
              .select("id, full_name, email")
              .eq("store_id", identity.storeId!)
              .limit(5);
            if (q) qry = qry.or(`full_name.ilike.${safeLike},email.ilike.${safeLike}`);
            const { data } = await qry;
            for (const row of data || []) {
              results.push({
                kind: "customer",
                id: String(row.id),
                label: String(row.full_name || row.email || "Customer"),
                subtitle: String(row.email || "Customer"),
              });
            }
          })()
        );
      }

      await Promise.all(queries);
    }

    // Founder-only cross-store mentions
    if (identity.roleMode === "FOUNDER_OWNER" && (!kindFilter || kindFilter === "store")) {
      let qry = supabase
        .from("stores")
        .select("id, name, slug")
        .order("created_at", { ascending: false })
        .limit(6);
      if (q) qry = qry.or(`name.ilike.${safeLike},slug.ilike.${safeLike}`);
      const { data } = await qry;
      for (const row of data || []) {
        results.push({
          kind: "store",
          id: String(row.id),
          label: String(row.name),
          subtitle: `/${row.slug}`,
        });
      }
    }

    return NextResponse.json({ ok: true, items: results.slice(0, 20) });
  } catch (err) {
    return handleAgentRouteError(err);
  }
}
