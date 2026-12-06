import { Star } from "lucide-react";

export default function ProductRating({
  rating = 0,
  reviewCount,
  showCount = true,
  size = "sm",
}) {
  const rounded = Math.round(rating * 2) / 2;
  const starSize = size === "md" ? "h-4 w-4" : "h-3.5 w-3.5";

  return (
    <div className="inline-flex items-center gap-1.5" aria-label={`Rated ${rating} out of 5`}>
      <div className="flex items-center gap-0.5 text-accent">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={`${starSize} ${
              star <= rounded ? "fill-accent text-accent" : "fill-transparent text-bone"
            }`}
            aria-hidden="true"
          />
        ))}
      </div>
      <span className="text-xs font-semibold text-ink">{Number(rating).toFixed(1)}</span>
      {showCount && typeof reviewCount === "number" && (
        <span className="text-xs text-muted">({reviewCount})</span>
      )}
    </div>
  );
}
