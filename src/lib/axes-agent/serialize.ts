/**
 * Compact Data Serializer for LLM Context Windows
 * 
 * Replaces bloated JSON representations (repeated braces, quotes, and keys)
 * with high-density, token-optimized pipe-delimited tables and 1-line state snapshots.
 * Saves 50% - 70% input tokens when passing database rows to the model.
 */

export function toCompactTable<T extends Record<string, any>>(
  rows: T[],
  columns: (keyof T)[]
): string {
  if (!rows || rows.length === 0) return "EMPTY";
  const header = columns.map(String).join("|");
  const body = rows
    .map((row) =>
      columns
        .map((col) => {
          const val = row[col];
          if (val === null || val === undefined) return "";
          if (typeof val === "boolean") return val ? "1" : "0";
          if (typeof val === "object") return JSON.stringify(val).slice(0, 40);
          return String(val).replace(/\|/g, "/").replace(/[\r\n]+/g, " ");
        })
        .join("|")
    )
    .join("\n");

  return `${header}\n${body}`;
}

export function toCompactKeyValue(obj: Record<string, any>): string {
  return Object.entries(obj)
    .filter(([_, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => `${k}:${Array.isArray(v) ? v.join(",") : String(v)}`)
    .join("|");
}

export interface CompactStoreSnapshot {
  name: string;
  slug: string;
  currency: string;
  productsCount: number;
  lowStockCount: number;
  categoriesCount: number;
  ordersCount: number;
  pendingOrders: number;
  builderPages: string[];
}

export function formatStoreSnapshotHeader(s: CompactStoreSnapshot): string {
  return `STORE_STATE: Name:${s.name}|Slug:${s.slug}|Curr:${s.currency}|Prods:${s.productsCount}(Low:${s.lowStockCount})|Cats:${s.categoriesCount}|Orders:${s.ordersCount}(Pend:${s.pendingOrders})|Pages:${s.builderPages.join(",")}`;
}
