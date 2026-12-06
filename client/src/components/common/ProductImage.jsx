import { useState } from "react";
import { Package } from "lucide-react";

/**
 * Product image with fixed aspect ratio, lazy loading,
 * and neutral Bone tile fallback.
 */
export default function ProductImage({
  src,
  alt,
  aspectClass = "aspect-[4/3]",
  className = "",
  imgClassName = "object-contain",
  priority = false,
}) {
  const [hasError, setHasError] = useState(!src);

  return (
    <div
      className={`relative overflow-hidden bg-bone/35 ${aspectClass} ${className}`}
    >
      {!hasError && src ? (
        <img
          src={src}
          alt={alt}
          loading={priority ? "eager" : "lazy"}
          onError={() => setHasError(true)}
          className={`h-full w-full ${imgClassName}`}
        />
      ) : (
        <div
          className="flex h-full w-full flex-col items-center justify-center gap-2 bg-bone/55 p-4 text-muted"
          role="img"
          aria-label={alt || "Appliance preview unavailable"}
        >
          <Package
            className="h-8 w-8 stroke-[1.5]"
            aria-hidden="true"
          />

          <span className="text-center text-xs font-medium tracking-wide">
            {alt || "Image unavailable"}
          </span>
        </div>
      )}
    </div>
  );
}
