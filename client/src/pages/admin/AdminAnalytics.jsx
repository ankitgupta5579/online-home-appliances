import { Suspense, lazy, useEffect, useState } from "react";
import { getAdminAnalytics } from "../../services/orderService";
import { formatCurrency } from "../../utils/formatCurrency";
import { formatOrderStatus } from "../../utils/orderStatus";
import { usePageTitle } from "../../utils/usePageTitle";
import { SkeletonBlock } from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";

const AnalyticsChartsSection = lazy(() =>
  import("../../components/admin/AnalyticsChartsSection")
);

const EMPTY_ANALYTICS = {
  summary: {
    paidRevenue: 0,
    pendingCodAmount: 0,
    totalOrders: 0,
    activeOrders: 0,
    cancelledOrders: 0,
    paidOrders: 0,
    pendingOrders: 0,
  },
  paymentBreakdown: {
    cod: { orders: 0, paidRevenue: 0, pendingRevenue: 0 },
    razorpay: { orders: 0, paidRevenue: 0, pendingRevenue: 0 },
  },
  statusBreakdown: {},
  series: [],
  bestSelling: [],
  categorySales: [],
};

export default function AdminAnalytics() {
  usePageTitle("Sales Analytics");
  const [range, setRange] = useState("180d");
  const [analytics, setAnalytics] = useState(EMPTY_ANALYTICS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadAnalytics = async (selectedRange = range) => {
    setLoading(true);
    setError(null);
    try {
      const data = await getAdminAnalytics(selectedRange);
      setAnalytics({
        summary: data?.summary || EMPTY_ANALYTICS.summary,
        paymentBreakdown:
          data?.paymentBreakdown || EMPTY_ANALYTICS.paymentBreakdown,
        statusBreakdown: data?.statusBreakdown || {},
        series: data?.series || [],
        bestSelling: data?.bestSelling || [],
        categorySales: data?.categorySales || [],
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Could not load analytics."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let ignore = false;
    getAdminAnalytics(range)
      .then((data) => {
        if (ignore) return;
        setAnalytics({
          summary: data?.summary || EMPTY_ANALYTICS.summary,
          paymentBreakdown:
            data?.paymentBreakdown || EMPTY_ANALYTICS.paymentBreakdown,
          statusBreakdown: data?.statusBreakdown || {},
          series: data?.series || [],
          bestSelling: data?.bestSelling || [],
          categorySales: data?.categorySales || [],
        });
        setError(null);
      })
      .catch((err) => {
        if (!ignore) {
          setError(
            err.response?.data?.message ||
              err.message ||
              "Could not load analytics."
          );
        }
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [range]);

  const handleRangeChange = (nextRange) => {
    if (nextRange === range) return;
    setLoading(true);
    setRange(nextRange);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
            Store Performance
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-ink">
            Sales Analytics
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { label: "Last 30 days", value: "30d" },
            { label: "Last 90 days", value: "90d" },
            { label: "Last 6 months", value: "180d" },
          ].map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => handleRangeChange(opt.value)}
              className={`min-h-[40px] rounded-[8px] border px-3.5 text-xs font-semibold transition-colors cursor-pointer ${
                range === opt.value
                  ? "border-primary bg-primary text-surface"
                  : "border-bone bg-surface text-ink hover:bg-bg"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => loadAnalytics(range)} />
      ) : loading ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <SkeletonBlock className="h-80 w-full" />
          <SkeletonBlock className="h-80 w-full" />
          <SkeletonBlock className="h-80 w-full" />
          <SkeletonBlock className="h-80 w-full" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Payment & Status Summary */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-[12px] border border-bone bg-surface p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Paid Revenue
              </p>
              <p className="mt-2 font-serif text-2xl font-semibold text-ink">
                {formatCurrency(analytics.summary.paidRevenue)}
              </p>
              <p className="mt-1 text-xs text-muted">
                {analytics.summary.paidOrders} paid active orders
              </p>
            </div>

            <div className="rounded-[12px] border border-bone bg-surface p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Pending COD Collection
              </p>
              <p className="mt-2 font-serif text-2xl font-semibold text-ink">
                {formatCurrency(analytics.summary.pendingCodAmount)}
              </p>
              <p className="mt-1 text-xs text-muted">
                {analytics.paymentBreakdown.cod.orders} COD orders in period
              </p>
            </div>

            <div className="rounded-[12px] border border-bone bg-surface p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Razorpay Paid
              </p>
              <p className="mt-2 font-serif text-2xl font-semibold text-ink">
                {formatCurrency(analytics.paymentBreakdown.razorpay.paidRevenue)}
              </p>
              <p className="mt-1 text-xs text-muted">
                {analytics.paymentBreakdown.razorpay.orders} Razorpay active orders
              </p>
            </div>

            <div className="rounded-[12px] border border-bone bg-surface p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Order Volume
              </p>
              <p className="mt-2 font-serif text-2xl font-semibold text-ink">
                {analytics.summary.activeOrders}
              </p>
              <p className="mt-1 text-xs text-muted">
                {analytics.summary.cancelledOrders} cancelled excluded
              </p>
            </div>
          </div>

          {Object.keys(analytics.statusBreakdown).length > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-[12px] border border-bone bg-surface px-5 py-3.5 text-xs">
              <span className="mr-2 font-semibold uppercase tracking-wider text-muted">
                Status breakdown:
              </span>
              {Object.entries(analytics.statusBreakdown).map(([statusKey, count]) => (
                <span
                  key={statusKey}
                  className="rounded-[6px] border border-bone bg-bg px-2.5 py-1 font-medium text-ink"
                >
                  {formatOrderStatus(statusKey)}: <strong>{count}</strong>
                </span>
              ))}
            </div>
          )}

          <Suspense
            fallback={
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <SkeletonBlock className="h-80 w-full rounded-[12px]" />
                <SkeletonBlock className="h-80 w-full rounded-[12px]" />
                <SkeletonBlock className="h-80 w-full rounded-[12px]" />
                <SkeletonBlock className="h-80 w-full rounded-[12px]" />
              </div>
            }
          >
            <AnalyticsChartsSection analytics={analytics} />
          </Suspense>
        </div>
      )}
    </div>
  );
}
