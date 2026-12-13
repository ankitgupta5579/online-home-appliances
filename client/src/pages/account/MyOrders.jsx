import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Package } from "lucide-react";

import { useAuth } from "../../hooks/useAuth";
import { getMyOrders } from "../../services/orderService";
import { formatCurrency } from "../../utils/formatCurrency";
import { formatDate } from "../../utils/formatDate";
import {
  formatOrderStatus,
  getOrderStatusBadgeClass,
} from "../../utils/orderStatus";
import { usePageTitle } from "../../utils/usePageTitle";
import { SkeletonBlock } from "../../components/common/Loader";
import EmptyState from "../../components/common/EmptyState";
import ErrorState from "../../components/common/ErrorState";

export default function MyOrders() {
  usePageTitle("My Orders");

  const { user } = useAuth();
  const userId = user?._id || user?.id;

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Initial order loading and reload when the logged-in user changes.
  useEffect(() => {
    let ignore = false;

    async function fetchOrders() {
      try {
        const response = await getMyOrders(userId);

        if (ignore) return;

        // Support both an array response and { orders: [...] }.
        const list = Array.isArray(response)
          ? response
          : response?.orders || [];

        setOrders(list);
        setError(null);
      } catch (err) {
        if (!ignore) {
          setError(
            err.response?.data?.message ||
              err.message ||
              "Could not load your orders."
          );
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    fetchOrders();

    return () => {
      ignore = true;
    };
  }, [userId]);

  // Retry button handler.
  const handleRetry = async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await getMyOrders(userId);

      const list = Array.isArray(response)
        ? response
        : response?.orders || [];

      setOrders(list);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Could not load your orders."
      );
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <SkeletonBlock className="h-28 w-full" />
        <SkeletonBlock className="h-28 w-full" />
        <SkeletonBlock className="h-28 w-full" />
      </div>
    );
  }

  if (error) {
    return <ErrorState message={error} onRetry={handleRetry} />;
  }

  if (orders.length === 0) {
    return (
      <EmptyState
        icon={Package}
        title="No orders yet"
        description="Once you place an order, you can track delivery milestones and view invoices here."
        actionLabel="Browse appliances"
        actionTo="/products"
      />
    );
  }

  return (
    <div className="space-y-4">
      <h2 className="font-serif text-xl font-semibold text-ink">
        Order History ({orders.length})
      </h2>

      {orders.map((ord) => {
        const status = String(ord.orderStatus || "pending").toLowerCase();

        return (
          <article
            key={ord._id}
            className="rounded-[16px] border border-border bg-white p-5 shadow-[0_6px_24px_rgba(16,32,45,0.06)]"
          >
            {/* Order Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
              <div className="min-w-0">
                <p className="break-all text-[15px] font-semibold text-ink">
                  {ord.orderNumber || ord._id}
                </p>

                <p className="text-[14px] text-muted">
                  Placed on{" "}
                  {ord.createdAt ? formatDate(ord.createdAt) : "Date unavailable"}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <span
                  className={`rounded-[6px] px-2.5 py-1 text-[13px] font-semibold ${getOrderStatusBadgeClass(
                    status
                  )}`}
                >
                  {formatOrderStatus(status)}
                </span>

                <span className="text-[16px] font-semibold text-ink tabular-nums">
                  {formatCurrency(ord.totalAmount || 0)}
                </span>
              </div>
            </div>

            {/* Ordered Products */}
            <div className="mt-4 flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center sm:gap-4">
              <ul className="min-w-0 space-y-1 text-[15px] text-ink">
                {ord.items?.length > 0 ? (
                  ord.items.map((item, idx) => {
                    const product = item.product || {};
                    const productName =
                      item.name ||
                      item.productName ||
                      product.name ||
                      "Product";

                    return (
                      <li key={item._id || idx} className="break-words">
                        {productName}{" "}
                        <span className="text-[14px] text-muted">
                          × {item.quantity || 1}
                        </span>
                      </li>
                    );
                  })
                ) : (
                  <li className="text-muted">No item details available.</li>
                )}
              </ul>

              <Link
                to={`/account/orders/${ord._id}`}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 text-[15px] font-medium text-primary hover:underline"
              >
                View order details
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            {/* Payment Information */}
            <div className="mt-4 flex flex-wrap justify-between gap-2 border-t border-border pt-3 text-[14px] text-muted">
              <span>
                Payment: {String(ord.paymentMethod || "N/A").toUpperCase()}
              </span>

              <span>
                Payment status:{" "}
                {String(ord.paymentStatus || "PENDING").toUpperCase()}
              </span>
            </div>
          </article>
        );
      })}
    </div>
  );
}
