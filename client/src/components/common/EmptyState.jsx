import { PackageOpen } from "lucide-react";
import { Link } from "react-router-dom";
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
    <div className="flex flex-col items-center justify-center rounded-[12px] border border-bone bg-surface px-6 py-12 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full border border-bone bg-bg text-muted">
        <Icon className="h-6 w-6 stroke-[1.75]" aria-hidden="true" />
      </div>
      <h3 className="mt-4 font-serif text-xl font-semibold text-ink">{title}</h3>
      <p className="mt-2 max-w-md text-sm text-muted">{description}</p>
      {actionLabel && actionTo && (
        <Link to={actionTo} className="mt-6">
          <Button variant="primary">{actionLabel}</Button>
        </Link>
      )}
      {actionLabel && !actionTo && onAction && (
        <Button variant="primary" onClick={onAction} className="mt-6">
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
