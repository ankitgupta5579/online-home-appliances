import { ChevronLeft, ChevronRight } from "lucide-react";

export default function Pagination({
  currentPage,
  totalPages,
  onPageChange,
  className = "",
}) {
  if (totalPages <= 1) return null;

  const pages = [];
  const start = Math.max(1, currentPage - 2);
  const end = Math.min(totalPages, currentPage + 2);
  for (let p = start; p <= end; p += 1) {
    pages.push(p);
  }

  return (
    <nav
      aria-label="Pagination"
      className={`flex items-center justify-center gap-1.5 ${className}`}
    >
      <button
        type="button"
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage <= 1}
        aria-label="Previous page"
        className="flex h-11 min-w-[44px] items-center justify-center rounded-[8px] border border-bone bg-surface px-3 text-sm text-ink transition-colors hover:bg-bg disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>

      {start > 1 && (
        <>
          <button
            type="button"
            onClick={() => onPageChange(1)}
            className="flex h-11 min-w-[44px] items-center justify-center rounded-[8px] border border-bone bg-surface px-3 text-sm text-ink hover:bg-bg cursor-pointer"
          >
            1
          </button>
          {start > 2 && <span className="px-1 text-muted">…</span>}
        </>
      )}

      {pages.map((page) => {
        const active = page === currentPage;
        return (
          <button
            key={page}
            type="button"
            disabled={active}
            onClick={() => !active && onPageChange(page)}
            aria-current={active ? "page" : undefined}
            className={`flex h-11 min-w-[44px] items-center justify-center rounded-[8px] border px-3 text-sm font-medium transition-colors ${
              active
                ? "border-primary bg-primary text-surface cursor-default"
                : "border-bone bg-surface text-ink hover:bg-bg cursor-pointer"
            }`}
          >
            {page}
          </button>
        );
      })}

      {end < totalPages && (
        <>
          {end < totalPages - 1 && <span className="px-1 text-muted">…</span>}
          <button
            type="button"
            onClick={() => onPageChange(totalPages)}
            className="flex h-11 min-w-[44px] items-center justify-center rounded-[8px] border border-bone bg-surface px-3 text-sm text-ink hover:bg-bg cursor-pointer"
          >
            {totalPages}
          </button>
        </>
      )}

      <button
        type="button"
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage >= totalPages}
        aria-label="Next page"
        className="flex h-11 min-w-[44px] items-center justify-center rounded-[8px] border border-bone bg-surface px-3 text-sm text-ink transition-colors hover:bg-bg disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </nav>
  );
}
