import { useEffect, useRef, useState } from "react";

const imageFitCache = new Map();
const imageFitSubscribers = new Map();

function notifyFitSubscribers(url, mode) {
  const listeners = imageFitSubscribers.get(url);
  if (!listeners) return;
  listeners.forEach((cb) => cb(mode));
}

function canInspectCorsPixels(url) {
  return url.startsWith("https://res.cloudinary.com/");
}

function detectBackgroundFit(imgElement) {
  try {
    const canvas = document.createElement("canvas");
    const size = 16;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return "contain";

    ctx.drawImage(imgElement, 0, 0, size, size);
    const samplePoints = [
      [0, 0],
      [size - 1, 0],
      [0, size - 1],
      [size - 1, size - 1],
    ];

    for (const [x, y] of samplePoints) {
      const pixel = ctx.getImageData(x, y, 1, 1).data;
      const [r, g, b, a] = pixel;
      if (a < 235) {
        return "contain";
      }
      if (r >= 248 && g >= 248 && b >= 248) {
        continue;
      }
      // Only treat light-neutral studio grey backgrounds as full-bleed cover cutouts;
      // keep colorful or dark product scenes cleanly framed inside contain padding.
      const isLightNeutralGrey =
        r >= 210 &&
        g >= 210 &&
        b >= 210 &&
        Math.max(r, g, b) - Math.min(r, g, b) <= 18;
      if (isLightNeutralGrey) {
        return "cover";
      }
      return "contain";
    }

    return "contain";
  } catch {
    return "contain";
  }
}

/**
 * Product image with fixed 4:5 studio container, automatic edge-to-edge
 * object-cover framing on #F2F2F2 for grey-background photos and
 * object-contain with 24px padding on white for white/transparent photos,
 * explicit dimensions, lazy loading, and a minimal placeholder.
 */
export default function ProductImage({
  src,
  alt,
  aspectClass = "aspect-[4/5]",
  paddingClass,
  className = "",
  imgClassName,
  bgClass = "bg-white",
  fitMode = "auto",
  size = "default",
  priority = false,
  maxUpscale = null,
  width,
  height,
}) {
  const resolvedSrc =
    typeof src === "string"
      ? src.trim()
      : src && typeof src === "object" && typeof src.url === "string"
        ? src.url.trim()
        : "";

  const imgRef = useRef(null);
  const [failedSrc, setFailedSrc] = useState("");
  const [naturalSize, setNaturalSize] = useState(null);
  const [detectedFits, setDetectedFits] = useState(() =>
    resolvedSrc && imageFitCache.has(resolvedSrc)
      ? { [resolvedSrc]: imageFitCache.get(resolvedSrc) }
      : {}
  );
  const hasError = !resolvedSrc || failedSrc === resolvedSrc;

  const allowCors = Boolean(resolvedSrc && canInspectCorsPixels(resolvedSrc));

  useEffect(() => {
    if (fitMode !== "auto" || !allowCors || !resolvedSrc) return undefined;

    const handleFitUpdate = (mode) => {
      setDetectedFits((prev) =>
        prev[resolvedSrc] === mode ? prev : { ...prev, [resolvedSrc]: mode }
      );
    };

    if (imageFitCache.has(resolvedSrc)) {
      handleFitUpdate(imageFitCache.get(resolvedSrc));
    } else if (
      imgRef.current &&
      imgRef.current.complete &&
      imgRef.current.naturalWidth > 0
    ) {
      const mode = detectBackgroundFit(imgRef.current);
      imageFitCache.set(resolvedSrc, mode);
      handleFitUpdate(mode);
      notifyFitSubscribers(resolvedSrc, mode);
    }

    let listeners = imageFitSubscribers.get(resolvedSrc);
    if (!listeners) {
      listeners = new Set();
      imageFitSubscribers.set(resolvedSrc, listeners);
    }
    listeners.add(handleFitUpdate);

    return () => {
      listeners.delete(handleFitUpdate);
      if (listeners.size === 0) {
        imageFitSubscribers.delete(resolvedSrc);
      }
    };
  }, [fitMode, allowCors, resolvedSrc]);

  const resolvedFit =
    fitMode !== "auto"
      ? fitMode
      : detectedFits[resolvedSrc] ||
        imageFitCache.get(resolvedSrc) ||
        "contain";

  const isCover =
    resolvedFit === "cover" || Boolean(imgClassName?.includes("object-cover"));

  const resolvedContainerBg = hasError
    ? "bg-surface-alt"
    : isCover
      ? "bg-[#F2F2F2]"
      : bgClass;

  const resolvedPadding =
    paddingClass !== undefined
      ? paddingClass
      : isCover
        ? ""
        : size === "sm"
          ? "p-2"
          : "p-6";

  const hasObjectFit = Boolean(
    imgClassName &&
      /\bobject-(cover|contain|fill|none|scale-down)\b/.test(imgClassName)
  );
  const resolvedImgClass = `${
    hasObjectFit ? "" : isCover ? "object-cover" : "object-contain"
  } ${imgClassName || ""}`.trim();

  const handleLoad = (e) => {
    const imgEl = e.currentTarget;
    if (imgEl.naturalWidth > 0 && imgEl.naturalHeight > 0) {
      setNaturalSize({
        src: resolvedSrc,
        width: imgEl.naturalWidth,
        height: imgEl.naturalHeight,
      });
    }
    if (fitMode !== "auto" || !allowCors || !resolvedSrc) return;
    const cached = imageFitCache.get(resolvedSrc);
    if (cached) {
      setDetectedFits((prev) =>
        prev[resolvedSrc] === cached ? prev : { ...prev, [resolvedSrc]: cached }
      );
      return;
    }
    const mode = detectBackgroundFit(imgEl);
    imageFitCache.set(resolvedSrc, mode);
    setDetectedFits((prev) =>
      prev[resolvedSrc] === mode ? prev : { ...prev, [resolvedSrc]: mode }
    );
    notifyFitSubscribers(resolvedSrc, mode);
  };

  const activeNaturalSize =
    naturalSize?.src === resolvedSrc ? naturalSize : null;
  const maxUpscaleStyle =
    maxUpscale && !isCover && activeNaturalSize
      ? {
          maxWidth: `${Math.round(activeNaturalSize.width * maxUpscale)}px`,
          maxHeight: `${Math.round(activeNaturalSize.height * maxUpscale)}px`,
        }
      : undefined;

  return (
    <div
      className={`relative overflow-hidden ${resolvedContainerBg} ${aspectClass} ${className}`}
    >
      {!hasError ? (
        <div
          className={`flex h-full w-full items-center justify-center ${resolvedPadding}`}
        >
          <img
            ref={imgRef}
            src={resolvedSrc}
            alt={alt}
            width={width}
            height={height}
            crossOrigin={allowCors ? "anonymous" : undefined}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : undefined}
            decoding={priority ? "sync" : "async"}
            onLoad={handleLoad}
            onError={() => setFailedSrc(resolvedSrc)}
            style={maxUpscaleStyle}
            className={`h-full w-full ${resolvedImgClass}`}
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
