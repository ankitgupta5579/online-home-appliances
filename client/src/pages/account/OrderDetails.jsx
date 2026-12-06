import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Circle, XCircle } from "lucide-react";
import { getOrderById } from "../../services/orderService";
import { formatCurrency } from "../../utils/formatCurrency";
import { formatDate } from "../../utils/formatDate";
import { usePageTitle } from "../../utils/usePageTitle";
import { SkeletonBlock } from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import ProductImage from "../../components/common/ProductImage";

const TIMELINE_STEPS = [
  { key: "pending", label: "Order placed" },
  { key: "confirmed", label: "Confirmed" },
  { key: "processing", label: "Quality check & dispatch prep" },
  { key: "shipped", label: "In transit" },
  { key: "delivered", label: "Delivered" },
];

export default function OrderDetails() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  usePageTitle(order?.orderNumber || "Order Details");

  const loadOrder = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getOrderById(id);
      setOrder(data);
    } catch (err) {
      setError(err.message || "Could not load order details.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  if (error) return <ErrorState message={error} onRetry={loadOrder} />;

  if (loading || !order) {
    return (
      <div className="space-y-4">
        <SkeletonBlock className="h-24 w-full" />
        <SkeletonBlock className="h-48 w-full" />
      </div>
    );
  }

  const currentIdx = TIMELINE_STEPS.findIndex((s) => s.key === order.orderStatus);
  const isCancelled = order.orderStatus === "cancelled";

  return (
    <div className="space-y-6">
      <Link
        to="/account/orders"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to my orders
      </Link>

      <div className="rounded-[12px] border border-bone bg-surface p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-bone pb-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              Order Reference
            </p>
            <h2 className="mt-1 font-serif text-2xl font-semibold text-ink">
              {order.orderNumber}
            </h2>
            <p className="mt-1 text-xs text-muted">
              Placed on {formatDate(order.createdAt, { includeTime: true })}
            </p>
          </div>
          <div className="text-left sm:text-right">
            <span className="inline-block rounded-[6px] border border-bone bg-bg px-3 py-1 text-xs font-semibold capitalize text-ink">
              {order.orderStatus}
            </span>
            <p className="mt-1.5 text-xs text-muted capitalize">
              Payment: {order.paymentMethod} ({order.paymentStatus})
            </p>
          </div>
        </div>

        {/* Status Timeline */}
        <div className="py-6">
          <h3 className="mb-4 text-xs font-semibold uppercase tracking-wider text-muted">
            Delivery Progress
          </h3>
          {isCancelled ? (
            <div className="flex items-center gap-3 rounded-[8px] border border-sale/25 bg-sale/5 p-4 text-sm text-sale">
              <XCircle className="h-5 w-5 shrink-0" />
              <span>This order was cancelled. Any prepaid amount is refunded to your original source.</span>
            </div>
          ) : (
            <ol className="grid gap-4 sm:grid-cols-5">
              {TIMELINE_STEPS.map((step, idx) => {
                const completed = idx <= currentIdx;
                return (
                  <li key={step.key} className="flex items-start gap-2.5 sm:flex-col">
                    {completed ? (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-success" />
                    ) : (
                      <Circle className="h-5 w-5 shrink-0 text-bone" />
                    )}
                    <span
                      className={`text-xs font-medium ${
                        completed ? "text-ink" : "text-muted"
                      }`}
                    >
                      {step.label}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        {/* Items */}
        <div className="border-t border-bone pt-5">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">
            Items
          </h3>
          <ul className="divide-y divide-bone">
            {order.items?.map((item, idx) => (
              <li key={idx} className="flex items-center gap-4 py-3">
                <div className="w-16 shrink-0">
                  <ProductImage
                    src={item.image}
                    alt={item.name}
                    aspectClass="aspect-[4/3]"
                    className="rounded-[6px]"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <Link
                    to={`/products/${item.productId}`}
                    className="block truncate text-sm font-semibold text-ink hover:text-primary"
                  >
                    {item.name}
                  </Link>
                  <p className="text-xs text-muted">
                    Qty {item.quantity} × {formatCurrency(item.price)}
                  </p>
                </div>
                <span className="text-sm font-bold text-ink">
                  {formatCurrency(item.price * item.quantity)}
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* Address & Totals */}
        <div className="mt-6 grid gap-6 border-t border-bone pt-6 sm:grid-cols-2">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
              Shipping Address
            </h3>
            {order.shippingAddress && (
              <div className="mt-2 text-sm text-ink">
                <p className="font-semibold">{order.shippingAddress.fullName}</p>
                <p className="text-muted">
                  {order.shippingAddress.line1}
                  {order.shippingAddress.line2
                    ? `, ${order.shippingAddress.line2}`
                    : ""}
                </p>
                <p className="text-muted">
                  {order.shippingAddress.city}, {order.shippingAddress.state} —{" "}
                  {order.shippingAddress.pincode}
                </p>
                <p className="mt-1 text-xs text-muted">
                  Phone: {order.shippingAddress.phone}
                </p>
              </div>
            )}
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
              Payment Breakdown
            </h3>
            <dl className="mt-2 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Subtotal</dt>
                <dd className="text-ink">{formatCurrency(order.subtotal)}</dd>
              </div>
              {order.discount > 0 && (
                <div className="flex justify-between text-success">
                  <dt>Discount ({order.couponCode || "Coupon"})</dt>
                  <dd>−{formatCurrency(order.discount)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-muted">Delivery</dt>
                <dd className="text-ink">
                  {order.deliveryCharge === 0
                    ? "Complimentary"
                    : formatCurrency(order.deliveryCharge)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-bone pt-2 font-bold text-ink">
                <dt>Total</dt>
                <dd>{formatCurrency(order.totalAmount)}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}
