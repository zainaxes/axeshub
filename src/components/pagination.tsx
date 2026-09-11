"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

interface PaginationProps {
  currentPage: number;
  pageSize: number;
  totalItems: number;
}

export function Pagination({ currentPage, pageSize, totalItems }: PaginationProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalPages <= 1) return null;

  function createPageUrl(pageNumber: number) {
    const params = new URLSearchParams(searchParams.toString());
    if (pageNumber > 1) {
      params.set("page", pageNumber.toString());
    } else {
      params.delete("page");
    }
    return `${pathname}?${params.toString()}`;
  }

  const startItem = (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalItems);

  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-6 border-t border-border mt-6">
      <div className="text-xs text-muted-foreground">
        Showing <strong className="text-foreground">{startItem}</strong> to{" "}
        <strong className="text-foreground">{endItem}</strong> of{" "}
        <strong className="text-foreground">{totalItems}</strong> products
      </div>

      <div className="flex items-center gap-2">
        {/* Previous Button */}
        {currentPage > 1 ? (
          <Link
            href={createPageUrl(currentPage - 1)}
            className="rounded-md border border-input bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted transition-colors"
          >
            ← Previous
          </Link>
        ) : (
          <span className="rounded-md border border-input/50 px-3 py-1.5 text-xs font-medium text-muted-foreground/50 cursor-not-allowed">
            ← Previous
          </span>
        )}

        {/* Page numbers */}
        <div className="flex items-center gap-1">
          {Array.from({ length: totalPages }, (_, i) => i + 1)
            .filter((p) => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1)
            .map((p, index, array) => {
              const showEllipsis = index > 0 && p - array[index - 1] > 1;
              return (
                <div key={p} className="flex items-center">
                  {showEllipsis && (
                    <span className="px-1 text-xs text-muted-foreground">...</span>
                  )}
                  <Link
                    href={createPageUrl(p)}
                    className={`min-w-[32px] text-center rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
                      p === currentPage
                        ? "bg-primary text-primary-foreground font-bold"
                        : "border border-input hover:bg-muted"
                    }`}
                  >
                    {p}
                  </Link>
                </div>
              );
            })}
        </div>

        {/* Next Button */}
        {currentPage < totalPages ? (
          <Link
            href={createPageUrl(currentPage + 1)}
            className="rounded-md border border-input bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted transition-colors"
          >
            Next →
          </Link>
        ) : (
          <span className="rounded-md border border-input/50 px-3 py-1.5 text-xs font-medium text-muted-foreground/50 cursor-not-allowed">
            Next →
          </span>
        )}
      </div>
    </div>
  );
}
