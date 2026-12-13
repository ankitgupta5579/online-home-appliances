import { useState } from "react";

function resolveApplianceType(category = "", alt = "") {
  const haystack = `${category} ${alt}`.toLowerCase();
  if (/air\s*conditioner|split\s*ac|window\s*ac|\bac\b/.test(haystack)) {
    return "air-conditioner";
  }
  if (/air\s*cooler|desert\s*cooler|tower\s*cooler/.test(haystack)) {
    return "air-cooler";
  }
  if (/refrigerator|fridge|freezer/.test(haystack)) {
    return "refrigerator";
  }
  if (/washing\s*machine|washer|dryer/.test(haystack)) {
    return "washing-machine";
  }
  if (/television|smart\s*tv|\boled\b|\bqled\b|\btv\b/.test(haystack)) {
    return "television";
  }
  if (/microwave|oven|otg/.test(haystack)) {
    return "microwave";
  }
  if (/dishwasher/.test(haystack)) {
    return "dishwasher";
  }
  if (/vacuum|cleaner/.test(haystack)) {
    return "vacuum";
  }
  if (/water\s*purifier|purifier|\bro\b/.test(haystack)) {
    return "water-purifier";
  }
  return "appliance";
}

function ApplianceSilhouette({ type }) {
  const commonProps = {
    viewBox: "0 0 96 96",
    fill: "none",
    xmlns: "http://www.w3.org/2000/svg",
    className: "h-20 w-20 sm:h-24 sm:w-24",
    "aria-hidden": "true",
  };

  switch (type) {
    case "air-conditioner":
      return (
        <svg {...commonProps}>
          <rect
            x="10"
            y="26"
            width="76"
            height="28"
            rx="5"
            stroke="#1C2430"
            strokeOpacity="0.34"
            strokeWidth="1.4"
          />
          <line
            x1="15"
            y1="44"
            x2="81"
            y2="44"
            stroke="#1C2430"
            strokeOpacity="0.22"
            strokeWidth="1.2"
          />
          <line
            x1="20"
            y1="49"
            x2="76"
            y2="49"
            stroke="#8A5A2B"
            strokeOpacity="0.55"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
          <circle cx="74" cy="34" r="1.5" fill="#8A5A2B" fillOpacity="0.7" />
          <path
            d="M28 60C28 65 25 68 23 71M48 60C48 66 48 69 48 73M68 60C68 65 71 68 73 71"
            stroke="#1C2430"
            strokeOpacity="0.24"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </svg>
      );

    case "refrigerator":
      return (
        <svg {...commonProps}>
          <rect
            x="30"
            y="12"
            width="36"
            height="70"
            rx="3"
            stroke="#1C2430"
            strokeOpacity="0.34"
            strokeWidth="1.4"
          />
          <line
            x1="30"
            y1="37"
            x2="66"
            y2="37"
            stroke="#1C2430"
            strokeOpacity="0.26"
            strokeWidth="1.3"
          />
          <line
            x1="60"
            y1="21"
            x2="60"
            y2="31"
            stroke="#8A5A2B"
            strokeOpacity="0.6"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <line
            x1="60"
            y1="43"
            x2="60"
            y2="58"
            stroke="#8A5A2B"
            strokeOpacity="0.6"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <line
            x1="34"
            y1="82"
            x2="34"
            y2="85"
            stroke="#1C2430"
            strokeOpacity="0.34"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <line
            x1="62"
            y1="82"
            x2="62"
            y2="85"
            stroke="#1C2430"
            strokeOpacity="0.34"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      );

    case "washing-machine":
      return (
        <svg {...commonProps}>
          <rect
            x="22"
            y="14"
            width="52"
            height="68"
            rx="4"
            stroke="#1C2430"
            strokeOpacity="0.34"
            strokeWidth="1.4"
          />
          <line
            x1="22"
            y1="29"
            x2="74"
            y2="29"
            stroke="#1C2430"
            strokeOpacity="0.24"
            strokeWidth="1.2"
          />
          <circle cx="48" cy="21.5" r="2.5" stroke="#8A5A2B" strokeOpacity="0.65" strokeWidth="1.3" />
          <line x1="28" y1="21.5" x2="36" y2="21.5" stroke="#1C2430" strokeOpacity="0.28" strokeWidth="1.3" strokeLinecap="round" />
          <circle cx="48" cy="54" r="16" stroke="#1C2430" strokeOpacity="0.34" strokeWidth="1.4" />
          <circle cx="48" cy="54" r="10.5" stroke="#1C2430" strokeOpacity="0.2" strokeWidth="1.2" />
        </svg>
      );

    case "television":
      return (
        <svg {...commonProps}>
          <rect
            x="12"
            y="22"
            width="72"
            height="44"
            rx="2.5"
            stroke="#1C2430"
            strokeOpacity="0.34"
            strokeWidth="1.4"
          />
          <rect
            x="16"
            y="26"
            width="64"
            height="36"
            rx="1"
            stroke="#1C2430"
            strokeOpacity="0.16"
            strokeWidth="1"
          />
          <line
            x1="48"
            y1="66"
            x2="48"
            y2="75"
            stroke="#1C2430"
            strokeOpacity="0.34"
            strokeWidth="1.6"
          />
          <line
            x1="34"
            y1="75"
            x2="62"
            y2="75"
            stroke="#8A5A2B"
            strokeOpacity="0.6"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      );

    case "microwave":
      return (
        <svg {...commonProps}>
          <rect
            x="14"
            y="26"
            width="68"
            height="44"
            rx="3.5"
            stroke="#1C2430"
            strokeOpacity="0.34"
            strokeWidth="1.4"
          />
          <rect
            x="20"
            y="33"
            width="42"
            height="30"
            rx="2"
            stroke="#1C2430"
            strokeOpacity="0.24"
            strokeWidth="1.2"
          />
          <circle cx="71" cy="56" r="3.5" stroke="#8A5A2B" strokeOpacity="0.65" strokeWidth="1.3" />
          <line x1="68" y1="36" x2="74" y2="36" stroke="#1C2430" strokeOpacity="0.28" strokeWidth="1.2" strokeLinecap="round" />
          <line x1="68" y1="42" x2="74" y2="42" stroke="#1C2430" strokeOpacity="0.28" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      );

    case "dishwasher":
      return (
        <svg {...commonProps}>
          <rect
            x="23"
            y="14"
            width="50"
            height="68"
            rx="3"
            stroke="#1C2430"
            strokeOpacity="0.34"
            strokeWidth="1.4"
          />
          <line
            x1="23"
            y1="25"
            x2="73"
            y2="25"
            stroke="#1C2430"
            strokeOpacity="0.22"
            strokeWidth="1.2"
          />
          <line
            x1="34"
            y1="32"
            x2="62"
            y2="32"
            stroke="#8A5A2B"
            strokeOpacity="0.65"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <rect x="33" y="42" width="30" height="28" rx="2" stroke="#1C2430" strokeOpacity="0.16" strokeWidth="1.1" />
        </svg>
      );

    case "air-cooler":
      return (
        <svg {...commonProps}>
          <rect
            x="30"
            y="14"
            width="36"
            height="64"
            rx="4"
            stroke="#1C2430"
            strokeOpacity="0.34"
            strokeWidth="1.4"
          />
          <rect
            x="35"
            y="22"
            width="26"
            height="28"
            rx="2"
            stroke="#1C2430"
            strokeOpacity="0.24"
            strokeWidth="1.2"
          />
          <path
            d="M37 29H59M37 35H59M37 41H59"
            stroke="#1C2430"
            strokeOpacity="0.22"
            strokeWidth="1.1"
          />
          <line x1="48" y1="57" x2="48" y2="69" stroke="#8A5A2B" strokeOpacity="0.55" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="36" cy="81" r="2" fill="#1C2430" fillOpacity="0.32" />
          <circle cx="60" cy="81" r="2" fill="#1C2430" fillOpacity="0.32" />
        </svg>
      );

    case "vacuum":
      return (
        <svg {...commonProps}>
          <rect
            x="42"
            y="14"
            width="12"
            height="24"
            rx="3"
            stroke="#1C2430"
            strokeOpacity="0.34"
            strokeWidth="1.4"
          />
          <line x1="48" y1="38" x2="48" y2="73" stroke="#8A5A2B" strokeOpacity="0.65" strokeWidth="1.8" />
          <rect
            x="31"
            y="73"
            width="34"
            height="8"
            rx="2.5"
            stroke="#1C2430"
            strokeOpacity="0.34"
            strokeWidth="1.4"
          />
        </svg>
      );

    case "water-purifier":
      return (
        <svg {...commonProps}>
          <rect
            x="28"
            y="14"
            width="40"
            height="68"
            rx="5"
            stroke="#1C2430"
            strokeOpacity="0.34"
            strokeWidth="1.4"
          />
          <rect x="44" y="14" width="8" height="36" stroke="#1C2430" strokeOpacity="0.2" strokeWidth="1.1" />
          <path d="M48 48V56H44" stroke="#8A5A2B" strokeOpacity="0.7" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          <line x1="34" y1="74" x2="62" y2="74" stroke="#1C2430" strokeOpacity="0.24" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );

    default:
      return (
        <svg {...commonProps}>
          <rect
            x="22"
            y="20"
            width="52"
            height="56"
            rx="6"
            stroke="#1C2430"
            strokeOpacity="0.32"
            strokeWidth="1.4"
          />
          <circle cx="48" cy="48" r="13" stroke="#8A5A2B" strokeOpacity="0.55" strokeWidth="1.3" />
          <line x1="34" y1="29" x2="62" y2="29" stroke="#1C2430" strokeOpacity="0.22" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      );
  }
}

/**
 * Product image with fixed studio container, neutral backdrop,
 * automatic object-contain centering, and an editorial silhouette
 * placeholder when a product image is not yet available.
 */
export default function ProductImage({
  src,
  alt,
  brand = "",
  category = "",
  aspectClass = "aspect-square",
  paddingClass,
  className = "",
  imgClassName = "object-contain",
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
          ? "p-1.5"
          : "p-5";

  const applianceType = resolveApplianceType(category, alt);
  const secondaryLabel = [brand?.trim(), category?.trim()]
    .filter(Boolean)
    .join(" · ");

  return (
    <div
      className={`relative overflow-hidden bg-[#F7F5F0] ${aspectClass} ${className}`}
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
      ) : size === "sm" ? (
        <div
          className="flex h-full w-full items-center justify-center bg-[#F7F5F0] p-1.5"
          role="img"
          aria-label={alt || "Nivaas appliance"}
        >
          <span className="text-[8px] font-semibold uppercase tracking-[0.18em] text-muted">
            NIVAAS
          </span>
        </div>
      ) : (
        <div
          className="flex h-full w-full flex-col items-center justify-between bg-[#F7F5F0] px-5 pb-4 pt-6 text-center"
          role="img"
          aria-label={alt || "Nivaas appliance illustration"}
        >
          <div className="flex flex-1 items-center justify-center">
            <div className="flex h-28 w-28 items-center justify-center rounded-full bg-[#EFECE4]/70 sm:h-32 sm:w-32">
              <ApplianceSilhouette type={applianceType} />
            </div>
          </div>

          <div className="flex w-full flex-col items-center gap-1">
            {secondaryLabel && (
              <span className="max-w-[85%] truncate text-[10px] font-medium tracking-wide text-muted/85">
                {secondaryLabel}
              </span>
            )}
            <span className="text-[9px] font-semibold uppercase tracking-[0.28em] text-accent/80">
              NIVAAS
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
