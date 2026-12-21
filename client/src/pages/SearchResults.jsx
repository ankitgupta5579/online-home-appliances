import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Search } from "lucide-react";
import { searchProducts } from "../services/productService";
import { getStorefrontErrorMessage } from "../services/api";
import { usePageTitle } from "../utils/usePageTitle";
import { useWakeUpRetry } from "../hooks/useWakeUpRetry";
import ProductGrid from "../components/products/ProductGrid";
import { ProductGridSkeleton } from "../components/common/Loader";
import EmptyState from "../components/common/EmptyState";
import ErrorState from "../components/common/ErrorState";
import BackToHomeButton from "../components/common/BackToHomeButton";

export default function SearchResults() {
  const [searchParams] = useSearchParams();
  const query = searchParams.get("q") || "";
  usePageTitle(query ? `Search: ${query}` : "Search");

  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const runSearch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await searchProducts(query);
      setResults(res.items || []);
    } catch (err) {
      setError(getStorefrontErrorMessage(err, "Could not complete search."));
    } finally {
      setLoading(false);
    }
  }, [query]);

  useWakeUpRetry(error, runSearch);

  useEffect(() => {
    let ignore = false;
    searchProducts(query)
      .then((res) => {
        if (ignore) return;
        setResults(res.items || []);
        setError(null);
      })
      .catch((err) => {
        if (!ignore) {
          setError(getStorefrontErrorMessage(err, "Could not complete search."));
        }
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [query]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-12">
      <div className="mb-4">
        <BackToHomeButton />
      </div>
      <div className="mb-8 border-b border-border pb-6">
        <p className="text-[14px] font-medium text-accent-text">
          Search Results
        </p>
        <h1 className="mt-1 font-serif text-[clamp(2rem,3.6vw,3rem)] font-semibold leading-[1.08] text-ink">
          {query ? `Results for "${query}"` : "All Appliances"}
        </h1>
        {!loading && !error && (
          <p className="mt-1 text-[15px] text-muted">
            {results.length} matching {results.length === 1 ? "appliance" : "appliances"}
          </p>
        )}
      </div>

      {error ? (
        <ErrorState message={error} onRetry={runSearch} />
      ) : loading ? (
        <ProductGridSkeleton count={8} />
      ) : results.length === 0 ? (
        <EmptyState
          icon={Search}
          title={`No matches for "${query}"`}
          description="Try searching by appliance type (e.g. refrigerator, dishwasher, air purifier) or brand (e.g. Bosch, Sony, LG)."
          actionLabel="Browse full catalogue"
          actionTo="/products"
        />
      ) : (
        <ProductGrid products={results} />
      )}
    </div>
  );
}
