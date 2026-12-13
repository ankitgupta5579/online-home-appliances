import { PackageOpen } from "lucide-react";
import Button from "./Button";

export default function EmptyState({
  icon: Icon = PackageOpen,
  title = "Nothing here yet",
  description = "We couldn't find any items matching your view.",
  actionLabel,
  actionTo,
  onAction,
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[16px] border border-border bg-white px-6 py-12 text-center shadow-[0_6px_24px_rgba(16,32,45,0.06)]">
      <div className="flex h-14 w-14 items-center justify-center rounded-full border border-border bg-surface-alt text-muted">
        <Icon className="h-6 w-6 stroke-[1.75]" aria-hidden="true" />
      </div>
      <h3 className="mt-4 font-serif text-xl font-semibold text-ink">{title}</h3>
      <p className="mt-2 max-w-md text-[15px] text-muted">{description}</p>
      {actionLabel && actionTo && (
        <Button to={actionTo} variant="primary" className="mt-6">
          {actionLabel}
        </Button>
      )}
      {actionLabel && !actionTo && onAction && (
        <Button variant="primary" onClick={onAction} className="mt-6">
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
