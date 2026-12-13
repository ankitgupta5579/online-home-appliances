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
      className={`inline-flex min-h-[44px] items-center gap-2 rounded-[10px] border border-border bg-white px-4 py-2 text-[14px] font-medium text-ink transition-colors duration-200 hover:border-accent hover:bg-surface-alt ${className}`}
    >
      <ArrowLeft className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
      <span>{label}</span>
    </Link>
  );
}
