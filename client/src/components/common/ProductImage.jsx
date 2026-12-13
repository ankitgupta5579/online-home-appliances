import { useState } from "react";

/**
 * Product image with fixed studio container, pure white backdrop for cards,
 * automatic object-contain centering, explicit dimensions, and a minimal
 * --surface-alt + Nivaas logo-mark placeholder when no real image is present.
 */
export default function ProductImage({
  src,
  alt,
  aspectClass = "aspect-[4/5]",
  paddingClass,
  className = "",
  imgClassName = "object-contain",
  bgClass = "bg-white",
  size = "default",
  priority = false,
  width,
  height,
}) {
  const resolvedSrc =
    typeof src === "string"
      ? src.trim()
      : src && typeof src === "object" && typeof src.url === "string"
        ? src.url.trim()
        : "";

  const [failedSrc, setFailedSrc] = useState("");
  const hasError = !resolvedSrc || failedSrc === resolvedSrc;

  const isCover = imgClassName.includes("object-cover");
  const resolvedPadding =
    paddingClass !== undefined
      ? paddingClass
      : isCover
        ? ""
        : size === "sm"
          ? "p-2"
          : "p-5";

  return (
    <div
      className={`relative overflow-hidden ${hasError ? "bg-surface-alt" : bgClass} ${aspectClass} ${className}`}
    >
      {!hasError ? (
        <div
          className={`flex h-full w-full items-center justify-center ${resolvedPadding}`}
        >
          <img
            src={resolvedSrc}
            alt={alt}
            width={width}
            height={height}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : undefined}
            decoding={priority ? "sync" : "async"}
            onError={() => setFailedSrc(resolvedSrc)}
            className={`h-full w-full ${imgClassName}`}
          />
        </div>
      ) : (
        <div
          className="flex h-full w-full items-center justify-center bg-surface-alt p-6"
          role="img"
          aria-label={alt || "Nivaas appliance placeholder"}
        >
          <img
            src="/brand/logo-mark.svg"
            alt=""
            width={size === "sm" ? 28 : 56}
            height={size === "sm" ? 28 : 56}
            aria-hidden="true"
            className={`select-none opacity-15 ${
              size === "sm" ? "h-7 w-7" : "h-14 w-14"
            }`}
          />
        </div>
      )}
    </div>
  );
}
