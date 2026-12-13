import { Star } from "lucide-react";

export default function ProductRating({
  rating = 0,
  reviewCount,
  showCount = true,
  size = "sm",
  hideEmpty = false,
}) {
  const numericCount =
    typeof reviewCount === "number" ? reviewCount : Number(reviewCount || 0);
  const hasCountProp = reviewCount !== undefined && reviewCount !== null;

  if (hasCountProp && numericCount <= 0) {
    if (hideEmpty) return null;
    return (
      <span className="inline-flex items-center rounded-[6px] border border-gold-light bg-surface-alt px-2.5 py-0.5 text-[13px] font-semibold text-navy">
        New
      </span>
    );
  }

  const numericRating = Number(rating || 0);
  if (!hasCountProp && numericRating <= 0) {
    return null;
  }

  const rounded = Math.round(numericRating * 2) / 2;
  const starSize = size === "md" ? "h-4 w-4" : "h-3.5 w-3.5";

  return (
    <div
      className="inline-flex items-center gap-1.5"
      aria-label={`Rated ${numericRating.toFixed(1)} out of 5`}
    >
      <div className="flex items-center gap-0.5 text-gold">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={`${starSize} ${
              star <= rounded
                ? "fill-gold text-gold"
                : "fill-transparent text-bone"
            }`}
            aria-hidden="true"
          />
        ))}
      </div>
      <span className="text-[14px] font-semibold text-ink tabular-nums">
        {numericRating.toFixed(1)}
      </span>
      {showCount && hasCountProp && (
        <span className="text-[14px] text-muted tabular-nums">
          ({numericCount})
        </span>
      )}
    </div>
  );
}
