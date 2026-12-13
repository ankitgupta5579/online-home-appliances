import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

/**
 * Editorial "Return to home" navigation button for subpages.
 * @param {{ label?: string, className?: string }} props
 */
export default function BackToHomeButton({
  label = "Return to home",
  className = "",
}) {
  return (
    <Link
      to="/"
      className={`inline-flex items-center gap-1.5 rounded-[8px] border border-bone bg-surface px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-ink transition-colors hover:border-primary hover:bg-bg ${className}`}
    >
      <ArrowLeft className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
      <span>{label}</span>
    </Link>
  );
}
