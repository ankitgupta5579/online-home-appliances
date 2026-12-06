import { brand } from "../../config/brand";

/**
 * Text-only brand wordmark reading from src/config/brand.js.
 * @param {{ tone?: "dark" | "light", size?: "compact" | "large", className?: string }} props
 */
export default function Logo({ tone = "dark", size = "compact", className = "" }) {
  const colorClass = tone === "light" ? "text-bone" : "text-primary";
  const sizeClass =
    size === "large"
      ? "text-3xl sm:text-[34px] tracking-[0.02em]"
      : "text-2xl tracking-[0.02em]";

  return (
    <span
      className={`inline-flex items-baseline font-serif font-semibold leading-none select-none ${colorClass} ${sizeClass} ${className}`}
    >
      <span>{brand.name}</span>
      <span
        className="ml-0.5 inline-block h-1.5 w-1.5 rounded-full bg-accent"
        aria-hidden="true"
      />
    </span>
  );
}
