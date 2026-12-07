import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  IndianRupee,
  Package,
  ShoppingCart,
  Users,
  ArrowRight,
} from "lucide-react";
import {
  BarChart,
  Bar,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { getAllOrders } from "../../services/orderService";
import { getProducts } from "../../services/productService";
import { getCustomers } from "../../services/userService";
import { formatCurrency } from "../../utils/formatCurrency";
import { formatDate } from "../../utils/formatDate";
import { usePageTitle } from "../../utils/usePageTitle";
import StatsCard from "../../components/admin/StatsCard";
import DataTable from "../../components/admin/DataTable";
import {
  SkeletonBlock,
  TableSkeleton,
} from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";

// Fetch all dashboard data from the API.
async function fetchDashboardData() {
  const [orderList, productsResponse, customerList] =
    await Promise.all([
      getAllOrders(),
      getProducts({
        limit: 100,
        includeInactive: true,
      }),
      getCustomers(),
    ]);

  return {
    orders: orderList || [],
    products: productsResponse?.items || [],
    customers: customerList || [],
  };
}

// Build revenue data for the last six months.
function buildMonthlySales(orders) {
  const now = new Date();

  const months = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(
      now.getFullYear(),
      now.getMonth() - (5 - index),
      1
    );

    return {
      year: date.getFullYear(),
      monthIndex: date.getMonth(),
      month: date.toLocaleString("en-IN", {
        month: "short",
      }),
      revenue: 0,
    };
  });

  for (const order of orders) {
    // Count only successfully paid orders as revenue.
    if (
      order.paymentStatus !== "paid" ||
      order.orderStatus === "cancelled"
    ) {
      continue;
    }

    const createdAt = new Date(order.createdAt);

    if (Number.isNaN(createdAt.getTime())) continue;

    const month = months.find(
      (entry) =>
        entry.year === createdAt.getFullYear() &&
        entry.monthIndex === createdAt.getMonth()
    );

    if (month) {
      month.revenue += Number(order.totalAmount || 0);
    }
  }

  return months.map(({ month, revenue }) => ({
    month,
    revenue,
  }));
}

export default function AdminDashboard() {
  usePageTitle("Admin Dashboard");

  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Reload dashboard data. Used by the Retry button.
  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const result = await fetchDashboardData();

      setOrders(result.orders);
      setProducts(result.products);
      setCustomers(result.customers);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Could not load dashboard metrics."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial dashboard loading.
  useEffect(() => {
    let ignore = false;

    async function fetchDashboard() {
      try {
        const result = await fetchDashboardData();

        if (ignore) return;

        setOrders(result.orders);
        setProducts(result.products);
        setCustomers(result.customers);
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
  }, []);

  // Monthly revenue chart data.
  const monthlySales = useMemo(
    () => buildMonthlySales(orders),
    [orders]
  );

  // Calculate total successfully paid revenue.
  const totalSales = useMemo(
    () =>
      orders
        .filter(
          (order) =>
            order.paymentStatus === "paid" &&
            order.orderStatus !== "cancelled"
        )
        .reduce(
          (sum, order) =>
            sum + Number(order.totalAmount || 0),
          0
        ),
    [orders]
  );

  // Count pending orders.
  const pendingOrders = orders.filter(
    (order) => order.orderStatus === "pending"
  ).length;

  // Get the five most-reviewed products.
  const mostReviewed = useMemo(
    () =>
      [...products]
        .sort(
          (a, b) =>
            (b.reviewCount || 0) - (a.reviewCount || 0)
        )
        .slice(0, 5),
    [products]
  );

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
        <span className="rounded-[6px] border border-bone bg-bg px-2 py-0.5 text-xs font-medium capitalize">
          {row.orderStatus}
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
            value={formatCurrency(totalSales)}
            subtitle="Excludes unpaid and cancelled orders"
            icon={IndianRupee}
          />

          <StatsCard
            title="Orders"
            value={orders.length}
            subtitle={`${pendingOrders} awaiting confirmation`}
            icon={ShoppingCart}
          />

          <StatsCard
            title="Customers"
            value={customers.length}
            subtitle="Registered accounts"
            icon={Users}
          />

          <StatsCard
            title="Products"
            value={products.length}
            subtitle="Products currently loaded"
            icon={Package}
          />
        </div>
      )}

      {/* Monthly Revenue + Most Reviewed Products */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Monthly Revenue Chart */}
        <div className="rounded-[12px] border border-bone bg-surface p-6 lg:col-span-7">
          <h2 className="font-serif text-xl font-semibold text-ink">
            Monthly Paid Revenue
          </h2>

          <p className="mt-1 text-xs text-muted">
            Revenue from successfully paid orders over the last six months
          </p>

          <div className="mt-6 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlySales}>
                <CartesianGrid
                  stroke="#E6E0D6"
                  strokeDasharray="3 3"
                  vertical={false}
                />

                <XAxis
                  dataKey="month"
                  stroke="#5C5A55"
                  fontSize={12}
                />

                <YAxis
                  stroke="#5C5A55"
                  fontSize={12}
                  tickFormatter={(value) =>
                    `₹${Math.round(value / 1000)}k`
                  }
                />

                <Tooltip
                  formatter={(value) => [
                    formatCurrency(value),
                    "Paid Revenue",
                  ]}
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#E6E0D6",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />

                <Bar
                  dataKey="revenue"
                  fill="#1C2430"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Most Reviewed Products */}
        <div className="rounded-[12px] border border-bone bg-surface p-6 lg:col-span-5">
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

            {!loading && mostReviewed.length === 0 && (
              <li className="py-6 text-center text-sm text-muted">
                No products available.
              </li>
            )}
          </ul>
        </div>
      </div>

      {/* Recent Orders + Customer Activity */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Recent Orders */}
        <div className="space-y-4 lg:col-span-7">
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
              data={orders.slice(0, 5)}
              emptyMessage="No orders have been placed yet."
            />
          )}
        </div>

        {/* Recent Customer Activity */}
        <div className="rounded-[12px] border border-bone bg-surface p-6 lg:col-span-5">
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

          <ul className="mt-4 divide-y divide-bone">
            {customers.slice(0, 5).map((customer) => (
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

            {!loading && customers.length === 0 && (
              <li className="py-6 text-center text-sm text-muted">
                No customers found.
              </li>
            )}
          </ul>
        </div>
      </div>
    </div>
  );
}
