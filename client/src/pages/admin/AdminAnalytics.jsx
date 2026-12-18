import { Suspense, lazy, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { Loader2, RefreshCw, Sparkles } from "lucide-react";
import { getAdminAnalytics } from "../../services/orderService";
import { getAdminAnalyticsSummary } from "../../services/aiService";
import { formatCurrency } from "../../utils/formatCurrency";
import { formatOrderStatus } from "../../utils/orderStatus";
import { usePageTitle } from "../../utils/usePageTitle";
import { SkeletonBlock } from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import Button from "../../components/common/Button";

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
  const [aiSummary, setAiSummary] = useState("");
  const [aiSummaryRange, setAiSummaryRange] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState(null);
  const aiRequestIdRef = useRef(0);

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
    aiRequestIdRef.current += 1;
    setLoading(true);
    setAiLoading(false);
    setAiSummary("");
    setAiSummaryRange(null);
    setAiError(null);
    setRange(nextRange);
  };

  const handleGenerateAiSummary = async () => {
    if (aiLoading || loading) return;
    const requestId = aiRequestIdRef.current + 1;
    aiRequestIdRef.current = requestId;
    const requestedRange = range;
    setAiLoading(true);
    setAiError(null);

    try {
      const response = await getAdminAnalyticsSummary(analytics, requestedRange);
      if (aiRequestIdRef.current !== requestId) return;
      setAiSummary(response?.summary || "");
      setAiSummaryRange(requestedRange);
    } catch (err) {
      if (aiRequestIdRef.current !== requestId) return;
      setAiError(
        err.response?.data?.message ||
          err.message ||
          "Could not generate AI analytics summary right now."
      );
    } finally {
      if (aiRequestIdRef.current === requestId) {
        setAiLoading(false);
      }
    }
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

          {/* AI Executive Summary Card */}
          <section
            aria-label="AI Analytics Executive Summary"
            className="rounded-[12px] border border-border bg-surface p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-accent/40 bg-primary text-accent">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-serif text-lg font-semibold text-ink">
                    AI Business Insights
                  </h2>
                  <p className="text-xs text-muted">
                    Summarizes aggregated store metrics for the selected time range using Gemini AI (no customer PII shared).
                  </p>
                </div>
              </div>

              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleGenerateAiSummary}
                disabled={aiLoading}
              >
                {aiLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Generating insights...
                  </>
                ) : aiSummary && aiSummaryRange === range ? (
                  <>
                    <RefreshCw className="h-4 w-4" />
                    Regenerate summary
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 text-accent-text" />
                    Generate AI Summary
                  </>
                )}
              </Button>
            </div>

            {aiError && (
              <div
                role="alert"
                className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-sale/25 bg-sale/5 px-4 py-3 text-sm text-sale"
              >
                <span>{aiError}</span>
                <button
                  type="button"
                  onClick={handleGenerateAiSummary}
                  className="cursor-pointer font-semibold underline"
                >
                  Retry
                </button>
              </div>
            )}

            {aiSummary && aiSummaryRange === range ? (
              <div className="mt-4 overflow-x-auto break-words rounded-[10px] border border-border bg-surface-alt p-4 text-sm leading-relaxed text-ink">
                <ReactMarkdown
                  components={{
                    ul: ({ children }) => (
                      <ul className="list-disc space-y-2 pl-5">{children}</ul>
                    ),
                    ol: ({ children }) => (
                      <ol className="list-decimal space-y-2 pl-5">{children}</ol>
                    ),
                    li: ({ children }) => <li>{children}</li>,
                    p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
                    strong: ({ children }) => (
                      <strong className="font-semibold text-primary">
                        {children}
                      </strong>
                    ),
                  }}
                >
                  {aiSummary}
                </ReactMarkdown>
              </div>
            ) : (
              !aiLoading &&
              !aiError && (
                <p className="mt-4 text-xs text-muted">
                  Click <strong>Generate AI Summary</strong> to get a 4-point executive brief on paid revenue, pending COD balance, top appliances, and next actions.
                </p>
              )
            )}
          </section>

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
