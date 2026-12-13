/**
 * Brand logo component using the official Nivaas SVG brand assets.
 * @param {{ tone?: "dark" | "light", size?: "compact" | "large", variant?: "mark" | "lockup", className?: string }} props
 */
export default function Logo({
  tone = "dark",
  size = "compact",
  variant,
  className = "",
}) {
  const resolvedVariant = variant || (size === "large" ? "mark" : "lockup");

  if (resolvedVariant === "mark") {
    const dim = size === "large" ? 56 : 36;
    const sizeClass = size === "large" ? "h-14 w-14" : "h-9 w-9";
    return (
      <img
        src="/brand/logo-mark.svg"
        alt="Nivaas"
        width={dim}
        height={dim}
        className={`inline-block shrink-0 ${sizeClass} ${className}`}
      />
    );
  }

  const colorClass = tone === "light" ? "text-bone" : "text-[#111A2C]";

  return (
    <span
      className={`inline-flex items-center gap-2.5 select-none ${className}`}
    >
      <img
        src="/brand/logo-mark.svg"
        alt="Nivaas"
        width={30}
        height={30}
        className="block h-[30px] w-[30px] shrink-0"
      />
      <span
        className={`font-serif text-lg font-semibold uppercase tracking-[0.24em] leading-none ${colorClass}`}
      >
        NIVAAS
      </span>
    </span>
  );
}
