import { Suspense, lazy, useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  IndianRupee,
  Package,
  ShoppingCart,
  Users,
  ArrowRight,
} from "lucide-react";
import { getAdminAnalytics } from "../../services/orderService";
import { formatCurrency } from "../../utils/formatCurrency";
import { formatDate } from "../../utils/formatDate";
import {
  formatOrderStatus,
  getOrderStatusBadgeClass,
} from "../../utils/orderStatus";
import { usePageTitle } from "../../utils/usePageTitle";
import StatsCard from "../../components/admin/StatsCard";
import DataTable from "../../components/admin/DataTable";
import {
  SkeletonBlock,
  TableSkeleton,
} from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";

const DashboardSalesChart = lazy(() =>
  import("../../components/admin/DashboardSalesChart")
);

const EMPTY_OVERVIEW = {
  paidRevenue: 0,
  totalOrders: 0,
  pendingOrders: 0,
  totalCustomers: 0,
  totalProducts: 0,
};

function normalizeDashboardData(analytics) {
  return {
    overview: analytics?.overview || EMPTY_OVERVIEW,
    monthlySales: Array.isArray(analytics?.series)
      ? analytics.series.map((entry) => ({
          month: entry.label,
          revenue: Number(entry.revenue || 0),
        }))
      : [],
    mostReviewed: Array.isArray(analytics?.mostReviewedProducts)
      ? analytics.mostReviewedProducts
      : [],
    recentOrders: Array.isArray(analytics?.recentOrders)
      ? analytics.recentOrders
      : [],
    recentCustomers: Array.isArray(analytics?.recentCustomers)
      ? analytics.recentCustomers
      : [],
  };
}

export default function AdminDashboard() {
  usePageTitle("Admin Dashboard");

  const [overview, setOverview] = useState(EMPTY_OVERVIEW);
  const [monthlySales, setMonthlySales] = useState([]);
  const [mostReviewed, setMostReviewed] = useState([]);
  const [recentOrders, setRecentOrders] = useState([]);
  const [recentCustomers, setRecentCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const applyDashboardData = useCallback((analytics) => {
    const normalized = normalizeDashboardData(analytics);
    setOverview(normalized.overview);
    setMonthlySales(normalized.monthlySales);
    setMostReviewed(normalized.mostReviewed);
    setRecentOrders(normalized.recentOrders);
    setRecentCustomers(normalized.recentCustomers);
  }, []);

  // Reload dashboard data. Used by the Retry button.
  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const analytics = await getAdminAnalytics("180d");
      applyDashboardData(analytics);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Could not load dashboard metrics."
      );
    } finally {
      setLoading(false);
    }
  }, [applyDashboardData]);

  // Initial dashboard loading via backend analytics API.
  useEffect(() => {
    let ignore = false;

    async function fetchDashboard() {
      try {
        const analytics = await getAdminAnalytics("180d");

        if (ignore) return;
        applyDashboardData(analytics);
      } catch (err) {
        if (ignore) return;

        setError(
          err.response?.data?.message ||
            err.message ||
            "Could not load dashboard metrics."
        );
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    fetchDashboard();

    return () => {
      ignore = true;
    };
  }, [applyDashboardData]);

  // Recent orders table columns.
  const orderColumns = [
    {
      key: "orderNumber",
      header: "Order",
      render: (row) => (
        <span className="font-semibold">
          {row.orderNumber}
        </span>
      ),
    },
    {
      key: "customerName",
      header: "Customer",
      render: (row) => row.customerName || "Customer",
    },
    {
      key: "orderStatus",
      header: "Status",
      render: (row) => (
        <span
          className={`rounded-[6px] px-2 py-0.5 text-xs font-medium ${getOrderStatusBadgeClass(
            row.orderStatus
          )}`}
        >
          {formatOrderStatus(row.orderStatus)}
        </span>
      ),
    },
    {
      key: "totalAmount",
      header: "Total",
      render: (row) => (
        <span className="font-semibold">
          {formatCurrency(row.totalAmount)}
        </span>
      ),
    },
  ];

  // Display error state if dashboard loading fails.
  if (error) {
    return (
      <ErrorState
        message={error}
        onRetry={loadDashboard}
      />
    );
  }

  return (
    <div className="space-y-8">
      {/* Dashboard heading */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
            Overview
          </p>

          <h1 className="mt-1 font-serif text-3xl font-semibold text-ink">
            Admin Dashboard
          </h1>
        </div>

        <Link
          to="/admin/analytics"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
        >
          Detailed analytics
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {/* Statistics */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <SkeletonBlock className="h-28 w-full" />
          <SkeletonBlock className="h-28 w-full" />
          <SkeletonBlock className="h-28 w-full" />
          <SkeletonBlock className="h-28 w-full" />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatsCard
            title="Paid Revenue"
            value={formatCurrency(overview.paidRevenue)}
            subtitle="Excludes unpaid and cancelled orders"
            icon={IndianRupee}
          />

          <StatsCard
            title="Orders"
            value={overview.totalOrders}
            subtitle={`${overview.pendingOrders} awaiting confirmation`}
            icon={ShoppingCart}
          />

          <StatsCard
            title="Customers"
            value={overview.totalCustomers}
            subtitle="Registered accounts"
            icon={Users}
          />

          <StatsCard
            title="Products"
            value={overview.totalProducts}
            subtitle="Total products in catalogue"
            icon={Package}
          />
        </div>
      )}

      {/* Monthly Revenue + Most Reviewed Products */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Monthly Revenue Chart */}
        <div className="min-w-0 rounded-[12px] border border-bone bg-surface p-6 lg:col-span-7">
          <h2 className="font-serif text-xl font-semibold text-ink">
            Monthly Paid Revenue
          </h2>

          <p className="mt-1 text-xs text-muted">
            Revenue from successfully paid orders over the last six months
          </p>

          <div className="mt-6 h-72 w-full">
            {loading ? (
              <SkeletonBlock className="h-full w-full" />
            ) : monthlySales.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted">
                No revenue data recorded yet.
              </div>
            ) : (
              <Suspense fallback={<SkeletonBlock className="h-full w-full" />}>
                <DashboardSalesChart data={monthlySales} />
              </Suspense>
            )}
          </div>
        </div>

        {/* Most Reviewed Products */}
        <div className="min-w-0 rounded-[12px] border border-bone bg-surface p-6 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-semibold text-ink">
              Most Reviewed Appliances
            </h2>

            <Link
              to="/admin/products"
              className="text-xs font-medium text-primary hover:underline"
            >
              Manage
            </Link>
          </div>

          {loading ? (
            <div className="mt-4 space-y-3">
              {Array.from({ length: 4 }).map((_, idx) => (
                <SkeletonBlock key={idx} className="h-12 w-full" />
              ))}
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-bone">
              {mostReviewed.map((product) => (
                <li
                  key={product._id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">
                      {product.name}
                    </p>

                    <p className="text-xs text-muted">
                      {product.brand} · {product.reviewCount || 0} reviews
                    </p>
                  </div>

                  <span className="shrink-0 text-sm font-semibold text-ink">
                    {formatCurrency(product.price)}
                  </span>
                </li>
              ))}

              {mostReviewed.length === 0 && (
                <li className="py-6 text-center text-sm text-muted">
                  No products available.
                </li>
              )}
            </ul>
          )}
        </div>
      </div>

      {/* Recent Orders + Customer Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Recent Orders */}
        <div className="min-w-0 space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-semibold text-ink">
              Recent Orders
            </h2>

            <Link
              to="/admin/orders"
              className="text-xs font-medium text-primary hover:underline"
            >
              View all orders
            </Link>
          </div>

          {loading ? (
            <TableSkeleton rows={5} cols={4} />
          ) : (
            <DataTable
              columns={orderColumns}
              data={recentOrders}
              emptyMessage="No orders have been placed yet."
            />
          )}
        </div>

        {/* Recent Customer Activity */}
        <div className="min-w-0 rounded-[12px] border border-bone bg-surface p-6 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-semibold text-ink">
              Recent Customer Activity
            </h2>

            <Link
              to="/admin/customers"
              className="text-xs font-medium text-primary hover:underline"
            >
              All customers
            </Link>
          </div>

          {loading ? (
            <div className="mt-4 space-y-3">
              {Array.from({ length: 4 }).map((_, idx) => (
                <SkeletonBlock key={idx} className="h-12 w-full" />
              ))}
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-bone">
              {recentCustomers.map((customer) => (
                <li
                  key={customer._id}
                  className="flex items-center justify-between gap-3 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">
                      {customer.name}
                    </p>

                    <p className="text-xs text-muted">
                      {customer.city || "Location unavailable"} · Joined{" "}
                      {customer.joinedAt
                        ? formatDate(customer.joinedAt)
                        : "N/A"}
                    </p>
                  </div>

                  <span className="shrink-0 text-xs font-semibold text-primary">
                    {customer.ordersCount ?? 0} order(s)
                  </span>
                </li>
              ))}

              {recentCustomers.length === 0 && (
                <li className="py-6 text-center text-sm text-muted">
                  No customers found.
                </li>
              )}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
