import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { SlidersHorizontal } from "lucide-react";
import { getProducts } from "../services/productService";
import { getStorefrontErrorMessage } from "../services/api";
import { usePageTitle } from "../utils/usePageTitle";
import { useWakeUpRetry } from "../hooks/useWakeUpRetry";
import ProductGrid from "../components/products/ProductGrid";
import ProductFilters from "../components/products/ProductFilters";
import Pagination from "../components/common/Pagination";
import { ProductGridSkeleton } from "../components/common/Loader";
import EmptyState from "../components/common/EmptyState";
import ErrorState from "../components/common/ErrorState";
import Button from "../components/common/Button";
import BackToHomeButton from "../components/common/BackToHomeButton";

const SORT_OPTIONS = [
  { label: "Popularity", value: "popularity" },
  { label: "Price: Low to High", value: "price_asc" },
  { label: "Price: High to Low", value: "price_desc" },
  { label: "Top Rated", value: "rating" },
  { label: "Newest Arrivals", value: "newest" },
];

export default function Products() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const category = searchParams.get("category") || "";
  const brand = searchParams.get("brand") || "";
  const minPrice = searchParams.get("minPrice") || "";
  const maxPrice = searchParams.get("maxPrice") || "";
  const minRating = searchParams.get("minRating") || "";
  const sort = searchParams.get("sort") || "popularity";
  const search = searchParams.get("search") || "";
  const rawPage = Number.parseInt(searchParams.get("page") || "1", 10);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;

  usePageTitle(category || "All Appliances");

  const [data, setData] = useState({
    items: [],
    total: 0,
    page: 1,
    totalPages: 1,
    availableBrands: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchCatalogue = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getProducts({
        category,
        brand,
        minPrice: minPrice || 0,
        maxPrice: maxPrice || Infinity,
        minRating: minRating || 0,
        sort,
        search,
        page,
        limit: 12,
      });
      setData(res);
    } catch (err) {
      setError(getStorefrontErrorMessage(err, "Could not load appliances."));
    } finally {
      setLoading(false);
    }
  }, [category, brand, minPrice, maxPrice, minRating, sort, search, page]);

  useWakeUpRetry(error, fetchCatalogue);

  useEffect(() => {
    let ignore = false;
    getProducts({
      category,
      brand,
      minPrice: minPrice || 0,
      maxPrice: maxPrice || Infinity,
      minRating: minRating || 0,
      sort,
      search,
      page,
      limit: 12,
    })
      .then((res) => {
        if (ignore) return;
        setData(res);
        setError(null);
      })
      .catch((err) => {
        if (!ignore) {
          setError(getStorefrontErrorMessage(err, "Could not load appliances."));
        }
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [category, brand, minPrice, maxPrice, minRating, sort, search, page]);

  useEffect(() => {
    if (!drawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [drawerOpen]);

  const updateFilters = (patch) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(patch).forEach(([k, v]) => {
      if (v === "" || v === null || v === undefined) {
        next.delete(k);
      } else {
        next.set(k, String(v));
      }
    });
    if (!("page" in patch)) {
      next.set("page", "1");
    }
    if (next.toString() === searchParams.toString()) {
      return;
    }
    setLoading(true);
    setSearchParams(next);
  };

  const resetFilters = () => {
    if (!searchParams.toString()) return;
    setLoading(true);
    setSearchParams({});
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-12">
      <div className="mb-4">
        <BackToHomeButton />
      </div>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="text-[14px] font-medium text-accent-text">
            Appliance Catalogue
          </p>
          <h1 className="mt-1 font-serif text-[clamp(2rem,3.6vw,3rem)] font-semibold leading-[1.08] text-ink">
            {category || (brand ? `${brand} Appliances` : "All Home Appliances")}
          </h1>
          <p className="mt-1 text-[15px] text-muted">
            {loading
              ? "Loading models…"
              : `${data.total} ${data.total === 1 ? "model" : "models"} available`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="secondary"
            className="lg:hidden"
            onClick={() => setDrawerOpen(true)}
          >
            <SlidersHorizontal className="h-4 w-4" />
            Filters
          </Button>

          <div className="flex items-center gap-2">
            <label htmlFor="catalogue-sort" className="text-[14px] font-medium text-muted">
              Sort by
            </label>
            <select
              id="catalogue-sort"
              value={sort}
              onChange={(e) => updateFilters({ sort: e.target.value })}
              className="h-11 rounded-[10px] border border-border bg-white px-3 py-2 text-[14px] leading-tight text-ink focus:border-accent focus:outline-none"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[250px_1fr]">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block">
          <div className="sticky top-32 rounded-[16px] border border-border bg-white p-5 shadow-[0_6px_24px_rgba(16,32,45,0.06)]">
            <ProductFilters
              selectedCategory={category}
              selectedBrand={brand}
              minPrice={minPrice}
              maxPrice={maxPrice}
              minRating={minRating}
              availableBrands={data.availableBrands}
              onFilterChange={updateFilters}
              onReset={resetFilters}
            />
          </div>
        </aside>

        {/* Mobile Filter Drawer */}
        {drawerOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Product filters"
            className="fixed inset-0 z-50 flex bg-primary/45 backdrop-blur-[2px] lg:hidden"
            onClick={(e) => {
              if (e.target === e.currentTarget) setDrawerOpen(false);
            }}
          >
            <div className="h-full w-80 max-w-[85vw] overflow-y-auto border-r border-border bg-white p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-lg">
              <ProductFilters
                selectedCategory={category}
                selectedBrand={brand}
                minPrice={minPrice}
                maxPrice={maxPrice}
                minRating={minRating}
                availableBrands={data.availableBrands}
                onFilterChange={updateFilters}
                onReset={resetFilters}
                onCloseDrawer={() => setDrawerOpen(false)}
              />
            </div>
          </div>
        )}

        {/* Results */}
        <div className="min-w-0">
          {error ? (
            <ErrorState message={error} onRetry={fetchCatalogue} />
          ) : loading ? (
            <ProductGridSkeleton count={8} />
          ) : data.items.length === 0 ? (
            <EmptyState
              title="No appliances match your filters"
              description="Try adjusting your price range, brand, or category filters to see more models."
              actionLabel="Reset filters"
              onAction={resetFilters}
            />
          ) : (
            <>
              <ProductGrid products={data.items} />
              <Pagination
                currentPage={data.page}
                totalPages={data.totalPages}
                onPageChange={(nextPage) => updateFilters({ page: nextPage })}
                className="mt-10"
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
