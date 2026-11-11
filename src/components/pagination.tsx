"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";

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
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-6 border-t border-[#a59cb0] mt-6">
      <div className="text-xs text-[#3d3745] tabular-nums">
        Showing <span className="font-medium text-[#000000]">{startItem}</span> to{" "}
        <span className="font-medium text-[#000000]">{endItem}</span> of{" "}
        <span className="font-medium text-[#000000]">{totalItems}</span> items
      </div>

      <div className="flex items-center gap-2">
        {currentPage > 1 ? (
          <Link
            href={createPageUrl(currentPage - 1)}
            className="inline-flex items-center gap-1 h-8 rounded-lg border border-[#968da3] bg-[#d6d1dc] px-3 text-xs font-medium text-[#000000] hover:bg-[#bbb4c4] transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5 stroke-[1.5]" />
            <span>Previous</span>
          </Link>
        ) : (
          <span className="inline-flex items-center gap-1 h-8 rounded-lg border border-[#a59cb0] px-3 text-xs font-medium text-[#3d3745]/60 cursor-not-allowed">
            <ChevronLeft className="w-3.5 h-3.5 stroke-[1.5]" />
            <span>Previous</span>
          </span>
        )}

        <div className="flex items-center gap-1 tabular-nums">
          {Array.from({ length: totalPages }, (_, i) => i + 1)
            .filter((p) => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1)
            .map((p, index, array) => {
              const showEllipsis = index > 0 && p - array[index - 1] > 1;
              return (
                <div key={p} className="flex items-center">
                  {showEllipsis && (
                    <span className="px-1 text-xs text-[#3d3745]">...</span>
                  )}
                  <Link
                    href={createPageUrl(p)}
                    className={`min-w-8 h-8 inline-flex items-center justify-center rounded-lg px-2 text-xs font-medium transition-colors ${
                      p === currentPage
                        ? "bg-[#000000] text-[#e1dde7]"
                        : "border border-[#968da3] bg-[#d6d1dc] text-[#000000] hover:bg-[#bbb4c4]"
                    }`}
                  >
                    {p}
                  </Link>
                </div>
              );
            })}
        </div>

        {currentPage < totalPages ? (
          <Link
            href={createPageUrl(currentPage + 1)}
            className="inline-flex items-center gap-1 h-8 rounded-lg border border-[#968da3] bg-[#d6d1dc] px-3 text-xs font-medium text-[#000000] hover:bg-[#bbb4c4] transition-colors"
          >
            <span>Next</span>
            <ChevronRight className="w-3.5 h-3.5 stroke-[1.5]" />
          </Link>
        ) : (
          <span className="inline-flex items-center gap-1 h-8 rounded-lg border border-[#a59cb0] px-3 text-xs font-medium text-[#3d3745]/60 cursor-not-allowed">
            <span>Next</span>
            <ChevronRight className="w-3.5 h-3.5 stroke-[1.5]" />
          </span>
        )}
      </div>
    </div>
  );
}
