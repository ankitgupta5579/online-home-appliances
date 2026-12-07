import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Package } from "lucide-react";

import { useAuth } from "../../hooks/useAuth";
import { getMyOrders } from "../../services/orderService";
import { formatCurrency } from "../../utils/formatCurrency";
import { formatDate } from "../../utils/formatDate";
import { usePageTitle } from "../../utils/usePageTitle";
import { SkeletonBlock } from "../../components/common/Loader";
import EmptyState from "../../components/common/EmptyState";
import ErrorState from "../../components/common/ErrorState";

const STATUS_BADGE = {
  delivered: "bg-success/15 text-success",
  cancelled: "bg-sale/10 text-sale",
  shipped: "bg-primary/10 text-primary",
  processing: "bg-accent/15 text-accent",
  confirmed: "bg-bone text-ink",
  pending: "bg-bone text-muted",
};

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
            className="rounded-[12px] border border-bone bg-surface p-5"
          >
            {/* Order Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-bone pb-3">
              <div>
                <p className="text-sm font-semibold text-ink">
                  {ord.orderNumber || ord._id}
                </p>

                <p className="text-xs text-muted">
                  Placed on{" "}
                  {ord.createdAt ? formatDate(ord.createdAt) : "Date unavailable"}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <span
                  className={`rounded-[6px] px-2.5 py-1 text-xs font-semibold capitalize ${
                    STATUS_BADGE[status] || "bg-bone text-ink"
                  }`}
                >
                  {status}
                </span>

                <span className="text-sm font-bold text-ink">
                  {formatCurrency(ord.totalAmount || 0)}
                </span>
              </div>
            </div>

            {/* Ordered Products */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
              <ul className="space-y-1 text-sm text-ink">
                {ord.items?.length > 0 ? (
                  ord.items.map((item, idx) => {
                    const product = item.product || {};
                    const productName =
                      item.name ||
                      item.productName ||
                      product.name ||
                      "Product";

                    return (
                      <li key={item._id || idx}>
                        {productName}{" "}
                        <span className="text-xs text-muted">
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
                className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
              >
                View order details
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            {/* Payment Information */}
            <div className="mt-4 flex flex-wrap justify-between gap-2 border-t border-bone pt-3 text-xs text-muted">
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
