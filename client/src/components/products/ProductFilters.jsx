import { useEffect, useState } from "react";
import { X } from "lucide-react";
import Button from "../common/Button";
import { getCategories } from "../../services/productService";

const PRICE_RANGES = [
  { label: "Under ₹10,000", min: "", max: "10000" },
  { label: "₹10,000 – ₹30,000", min: "10000", max: "30000" },
  { label: "₹30,000 – ₹60,000", min: "30000", max: "60000" },
  { label: "Above ₹60,000", min: "60000", max: "" },
];

const RATINGS = [
  { label: "4.5★ & above", value: "4.5" },
  { label: "4.0★ & above", value: "4" },
  { label: "3.5★ & above", value: "3.5" },
];

export default function ProductFilters({
  selectedCategory,
  selectedBrand,
  minPrice,
  maxPrice,
  minRating,
  availableBrands = [],
  onFilterChange,
  onReset,
  onCloseDrawer,
}) {
  const activePriceKey = `${minPrice || ""}-${maxPrice || ""}`;
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    let ignore = false;
    getCategories()
      .then((list) => {
        if (!ignore && Array.isArray(list)) setCategories(list);
      })
      .catch(() => {});
    return () => {
      ignore = true;
    };
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-bone pb-3">
        <h2 className="font-sans text-sm font-semibold uppercase tracking-wider text-ink">
          Filters
        </h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onReset}
            className="text-xs font-medium text-primary underline hover:text-primary-hover cursor-pointer"
          >
            Clear all
          </button>
          {onCloseDrawer && (
            <button
              type="button"
              onClick={onCloseDrawer}
              aria-label="Close filters"
              className="flex h-9 w-9 items-center justify-center rounded-[8px] text-muted hover:bg-bone/50 lg:hidden cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Category */}
      <div>
        <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-muted">
          Category
        </p>
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => onFilterChange({ category: "" })}
            className={`flex min-h-[38px] w-full items-center rounded-[8px] px-2.5 text-left text-sm transition-colors cursor-pointer ${
              !selectedCategory
                ? "bg-primary font-medium text-surface"
                : "text-ink hover:bg-bone/40"
            }`}
          >
            All categories
          </button>
          {categories.map((cat) => {
            const active = selectedCategory === cat.name;
            return (
              <button
                key={cat._id}
                type="button"
                onClick={() =>
                  onFilterChange({ category: active ? "" : cat.name })
                }
                className={`flex min-h-[38px] w-full items-center rounded-[8px] px-2.5 text-left text-sm transition-colors cursor-pointer ${
                  active
                    ? "bg-primary font-medium text-surface"
                    : "text-ink hover:bg-bone/40"
                }`}
              >
                {cat.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Brand */}
      {availableBrands.length > 0 && (
        <div className="border-t border-bone pt-5">
          <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-muted">
            Brand
          </p>
          <div className="space-y-1.5">
            {availableBrands.map((brand) => {
              const checked = selectedBrand === brand;
              return (
                <label
                  key={brand}
                  className="flex min-h-[36px] cursor-pointer items-center gap-2.5 rounded-[8px] px-2 text-sm text-ink hover:bg-bone/30"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      onFilterChange({ brand: checked ? "" : brand })
                    }
                    className="h-4 w-4 accent-primary"
                  />
                  <span>{brand}</span>
                </label>
              );
            })}
          </div>
        </div>
      )}

      {/* Price */}
      <div className="border-t border-bone pt-5">
        <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-muted">
          Price Range
        </p>
        <div className="space-y-1.5">
          {PRICE_RANGES.map((range) => {
            const key = `${range.min}-${range.max}`;
            const checked = activePriceKey === key;
            return (
              <label
                key={range.label}
                className="flex min-h-[36px] cursor-pointer items-center gap-2.5 rounded-[8px] px-2 text-sm text-ink hover:bg-bone/30"
              >
                <input
                  type="radio"
                  name="priceRange"
                  checked={checked}
                  onChange={() =>
                    onFilterChange({
                      minPrice: range.min,
                      maxPrice: range.max,
                    })
                  }
                  className="h-4 w-4 accent-primary"
                />
                <span>{range.label}</span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Rating */}
      <div className="border-t border-bone pt-5">
        <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-muted">
          Customer Rating
        </p>
        <div className="space-y-1.5">
          {RATINGS.map((r) => {
            const checked = minRating === r.value;
            return (
              <label
                key={r.value}
                className="flex min-h-[36px] cursor-pointer items-center gap-2.5 rounded-[8px] px-2 text-sm text-ink hover:bg-bone/30"
              >
                <input
                  type="radio"
                  name="minRating"
                  checked={checked}
                  onChange={() =>
                    onFilterChange({ minRating: checked ? "" : r.value })
                  }
                  className="h-4 w-4 accent-primary"
                />
                <span>{r.label}</span>
              </label>
            );
          })}
        </div>
      </div>

      {onCloseDrawer && (
        <Button variant="primary" className="w-full lg:hidden" onClick={onCloseDrawer}>
          Apply filters
        </Button>
      )}
    </div>
  );
}
