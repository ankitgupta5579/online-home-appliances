export function SkeletonBlock({ className = "h-4 w-full" }) {
  return (
    <div
      className={`animate-pulse rounded-[8px] bg-border/60 ${className}`}
      aria-hidden="true"
    />
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-[16px] border border-border bg-white p-4">
      <SkeletonBlock className="aspect-[4/5] w-full rounded-[10px]" />
      <div className="mt-4 space-y-2.5">
        <SkeletonBlock className="h-3 w-20" />
        <SkeletonBlock className="h-4 w-5/6" />
        <SkeletonBlock className="h-4 w-2/3" />
        <div className="flex items-center justify-between pt-2">
          <SkeletonBlock className="h-5 w-24" />
          <SkeletonBlock className="h-4 w-14" />
        </div>
      </div>
    </div>
  );
}

export function ProductGridSkeleton({ count = 8 }) {
  return (
    <div
      className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
      aria-label="Loading products"
    >
      {Array.from({ length: count }).map((_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 6, cols = 5 }) {
  return (
    <div
      className="overflow-hidden rounded-[16px] border border-border bg-white p-4 space-y-3"
      aria-label="Loading table"
    >
      <SkeletonBlock className="h-9 w-full" />
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="grid gap-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {Array.from({ length: cols }).map((__, c) => (
            <SkeletonBlock key={c} className="h-6 w-full" />
          ))}
        </div>
      ))}
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-2" aria-label="Loading details">
      <SkeletonBlock className="aspect-[4/3] w-full rounded-[16px]" />
      <div className="space-y-4">
        <SkeletonBlock className="h-4 w-28" />
        <SkeletonBlock className="h-8 w-3/4" />
        <SkeletonBlock className="h-6 w-36" />
        <SkeletonBlock className="h-24 w-full" />
        <SkeletonBlock className="h-12 w-full" />
      </div>
    </div>
  );
}

export function PageFallback({ label = "Loading NIVAAS" }) {
  return (
    <div
      className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:py-12"
      aria-busy="true"
      aria-label={label}
    >
      <div className="mb-6 flex items-center gap-3">
        <img
          src="/brand/logo-mark.svg"
          alt="Nivaas"
          width={56}
          height={56}
          className="block h-14 w-14 shrink-0"
        />
        <span className="font-serif text-[16px] font-bold uppercase tracking-[0.22em] text-primary">
          NIVAAS
        </span>
        <span className="h-px flex-1 bg-border" aria-hidden="true" />
      </div>
      <div className="space-y-6">
        <SkeletonBlock className="h-10 w-64 max-w-full" />
        <SkeletonBlock className="h-56 w-full rounded-[16px]" />
        <ProductGridSkeleton count={4} />
      </div>
    </div>
  );
}

export function AccountFallback() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading account section">
      <SkeletonBlock className="h-8 w-52" />
      <div className="grid gap-4 sm:grid-cols-2">
        <SkeletonBlock className="h-28 w-full rounded-[16px]" />
        <SkeletonBlock className="h-28 w-full rounded-[16px]" />
      </div>
      <SkeletonBlock className="h-48 w-full rounded-[16px]" />
    </div>
  );
}

export function AdminFallback() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading admin panel">
      <div className="flex items-center gap-3">
        <img
          src="/brand/logo-mark.svg"
          alt="Nivaas Admin"
          width={56}
          height={56}
          className="block h-14 w-14 shrink-0"
        />
        <span className="text-[14px] font-semibold text-primary">
          Nivaas Admin
        </span>
        <span className="h-px flex-1 bg-border" aria-hidden="true" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SkeletonBlock className="h-24 w-full rounded-[16px]" />
        <SkeletonBlock className="h-24 w-full rounded-[16px]" />
        <SkeletonBlock className="h-24 w-full rounded-[16px]" />
        <SkeletonBlock className="h-24 w-full rounded-[16px]" />
      </div>
      <TableSkeleton rows={6} cols={5} />
    </div>
  );
}

export default ProductGridSkeleton;
