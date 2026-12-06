import { useCallback, useEffect, useState } from "react";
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
import { SkeletonBlock, TableSkeleton } from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";

const MONTHLY_SALES = [
  { month: "Jul", revenue: 312000 },
  { month: "Aug", revenue: 389000 },
  { month: "Sep", revenue: 445000 },
  { month: "Oct", revenue: 562000 },
  { month: "Nov", revenue: 648000 },
  { month: "Dec", revenue: 718000 },
];

export default function AdminDashboard() {
  usePageTitle("Admin Dashboard");
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ords, prodsRes, custs] = await Promise.all([
        getAllOrders(),
        getProducts({ limit: 100, includeInactive: true }),
        getCustomers(),
      ]);
      setOrders(ords || []);
      setProducts(prodsRes?.items || []);
      setCustomers(custs || []);
    } catch (err) {
      setError(err.message || "Could not load dashboard metrics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (error) return <ErrorState message={error} onRetry={loadDashboard} />;

  const totalSales = orders
    .filter((o) => o.orderStatus !== "cancelled")
    .reduce((sum, o) => sum + (o.totalAmount || 0), 0);

  const topSelling = [...products]
    .sort((a, b) => (b.reviewCount || 0) - (a.reviewCount || 0))
    .slice(0, 5);

  const orderColumns = [
    {
      key: "orderNumber",
      header: "Order",
      render: (row) => <span className="font-semibold">{row.orderNumber}</span>,
    },
    { key: "customerName", header: "Customer" },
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
        <span className="font-semibold">{formatCurrency(row.totalAmount)}</span>
      ),
    },
  ];

  return (
    <div className="space-y-8">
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

      {/* Stat Cards */}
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
            title="Total Sales"
            value={formatCurrency(totalSales)}
            subtitle="Excludes cancelled orders"
            icon={IndianRupee}
          />
          <StatsCard
            title="Orders"
            value={orders.length}
            subtitle={`${orders.filter((o) => o.orderStatus === "pending").length} awaiting dispatch`}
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
            subtitle="Across 9 categories"
            icon={Package}
          />
        </div>
      )}

      {/* Sales Chart + Top Selling */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-[12px] border border-bone bg-surface p-6 lg:col-span-7">
          <h2 className="font-serif text-xl font-semibold text-ink">
            Monthly Sales Revenue
          </h2>
          <p className="mt-1 text-xs text-muted">
            Gross appliance revenue in INR (last 6 months)
          </p>
          <div className="mt-6 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={MONTHLY_SALES}>
                <CartesianGrid stroke="#E6E0D6" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" stroke="#5C5A55" fontSize={12} />
                <YAxis
                  stroke="#5C5A55"
                  fontSize={12}
                  tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  formatter={(value) => [formatCurrency(value), "Revenue"]}
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#E6E0D6",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="revenue" fill="#1C2430" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-[12px] border border-bone bg-surface p-6 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-semibold text-ink">
              Top-Selling Appliances
            </h2>
            <Link
              to="/admin/products"
              className="text-xs font-medium text-primary hover:underline"
            >
              Manage
            </Link>
          </div>
          <ul className="mt-4 divide-y divide-bone">
            {topSelling.map((prod) => (
              <li key={prod._id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">{prod.name}</p>
                  <p className="text-xs text-muted">
                    {prod.brand} · {prod.reviewCount} verified orders/reviews
                  </p>
                </div>
                <span className="shrink-0 text-sm font-semibold text-ink">
                  {formatCurrency(prod.price)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Recent Orders + Customer Activity */}
      <div className="grid gap-6 lg:grid-cols-12">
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
            <DataTable columns={orderColumns} data={orders.slice(0, 5)} />
          )}
        </div>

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
            {customers.slice(0, 5).map((cust) => (
              <li key={cust._id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium text-ink">{cust.name}</p>
                  <p className="text-xs text-muted">
                    {cust.city} · Joined {formatDate(cust.joinedAt)}
                  </p>
                </div>
                <span className="shrink-0 text-xs font-semibold text-primary">
                  {cust.ordersCount} order(s)
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
