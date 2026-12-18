import { useState } from "react";
import { ZoomIn, ZoomOut } from "lucide-react";
import ProductImage from "../common/ProductImage";

export default function ProductGallery({
  images = [],
  productName = "Appliance",
}) {
  // Convert backend image objects into URL strings.
  // Also supports existing mock images stored as strings.
  const safeImages = images
    .map((image) => {
      if (typeof image === "string") {
        return image;
      }

      return image?.url || "";
    })
    .filter(Boolean);

  const displayImages = safeImages.length ? safeImages : [""];

  const [activeIndex, setActiveIndex] = useState(0);
  const [zoomed, setZoomed] = useState(false);

  const safeActiveIndex = activeIndex < displayImages.length ? activeIndex : 0;
  const currentSrc = displayImages[safeActiveIndex] ?? displayImages[0];

  return (
    <div className="space-y-3">
      {/* Main Product Image */}
      <div className="relative overflow-hidden rounded-[16px] border border-border bg-white shadow-[0_6px_24px_rgba(16,32,45,0.06)]">
        <div
          className={`transition-transform duration-200 ${
            zoomed ? "scale-125" : "scale-100"
          }`}
        >
          <ProductImage
            src={currentSrc}
            alt={productName}
            aspectClass="aspect-[4/3] sm:aspect-[5/4] lg:max-h-[460px]"
            bgClass="bg-white"
            fitMode="auto"
            maxUpscale={zoomed ? null : 1.35}
            width={720}
            height={576}
            priority
          />
        </div>

        {/* Zoom Button */}
        <button
          type="button"
          onClick={() => setZoomed((z) => !z)}
          aria-label={zoomed ? "Zoom out image" : "Zoom in image"}
          className="absolute right-3 top-3 flex h-11 w-11 min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-[10px] border border-border bg-white/95 text-ink shadow-sm hover:border-accent hover:bg-surface-alt"
        >
          {zoomed ? (
            <ZoomOut className="h-4 w-4" />
          ) : (
            <ZoomIn className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Product Image Thumbnails */}
      {displayImages.length > 1 && (
        <div className="flex gap-3 overflow-x-auto pb-1">
          {displayImages.map((img, idx) => (
            <button
              key={`${img}-${idx}`}
              type="button"
              onClick={() => {
                setActiveIndex(idx);
                setZoomed(false);
              }}
              aria-label={`View thumbnail ${idx + 1}`}
              className={`w-20 shrink-0 overflow-hidden rounded-[8px] border transition-colors cursor-pointer ${
                activeIndex === idx
                  ? "border-primary ring-1 ring-accent"
                  : "border-border hover:border-accent"
              }`}
            >
              <ProductImage
                src={img}
                alt={`${productName} thumbnail ${idx + 1}`}
                aspectClass="aspect-square"
                paddingClass="p-1.5"
                bgClass="bg-white"
                width={80}
                height={80}
                size="sm"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
