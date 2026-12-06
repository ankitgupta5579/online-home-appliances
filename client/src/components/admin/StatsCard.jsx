export default function StatsCard({ title, value, subtitle, icon: Icon }) {
  return (
    <div className="rounded-[12px] border border-bone bg-surface p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">
          {title}
        </p>
        {Icon && (
          <div className="flex h-9 w-9 items-center justify-center rounded-[8px] border border-bone bg-bg text-primary">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </div>
        )}
      </div>
      <p className="mt-3 font-serif text-2xl font-semibold text-ink sm:text-3xl">
        {value}
      </p>
      {subtitle && <p className="mt-1 text-xs text-muted">{subtitle}</p>}
    </div>
  );
}
