import { useCallback, useEffect, useState } from "react";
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
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await getMyOrders(user?.id);
      setOrders(list || []);
    } catch (err) {
      setError(err.message || "Could not load your orders.");
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  if (error) return <ErrorState message={error} onRetry={loadOrders} />;

  if (loading) {
    return (
      <div className="space-y-4">
        <SkeletonBlock className="h-28 w-full" />
        <SkeletonBlock className="h-28 w-full" />
        <SkeletonBlock className="h-28 w-full" />
      </div>
    );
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

      {orders.map((ord) => (
        <article
          key={ord._id}
          className="rounded-[12px] border border-bone bg-surface p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-bone pb-3">
            <div>
              <p className="text-sm font-semibold text-ink">{ord.orderNumber}</p>
              <p className="text-xs text-muted">
                Placed on {formatDate(ord.createdAt)}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span
                className={`rounded-[6px] px-2.5 py-1 text-xs font-semibold capitalize ${
                  STATUS_BADGE[ord.orderStatus] || "bg-bone text-ink"
                }`}
              >
                {ord.orderStatus}
              </span>
              <span className="text-sm font-bold text-ink">
                {formatCurrency(ord.totalAmount)}
              </span>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
            <ul className="space-y-1 text-sm text-ink">
              {ord.items?.map((item, idx) => (
                <li key={idx}>
                  {item.name}{" "}
                  <span className="text-xs text-muted">× {item.quantity}</span>
                </li>
              ))}
            </ul>
            <Link
              to={`/account/orders/${ord._id}`}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
            >
              View order details
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </article>
      ))}
    </div>
  );
}
