
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  Download,
  XCircle,
  Ban,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";

import {
  getOrderById,
  cancelOrder,
  downloadOrderInvoice,
} from "../../services/orderService";

import { formatCurrency } from "../../utils/formatCurrency";
import { formatDate } from "../../utils/formatDate";
import {
  formatOrderStatus,
  getOrderStatusBadgeClass,
} from "../../utils/orderStatus";
import { usePageTitle } from "../../utils/usePageTitle";
import { SkeletonBlock } from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";
import ProductImage from "../../components/common/ProductImage";
import ConfirmDialog from "../../components/common/ConfirmDialog";

const TIMELINE_STEPS = [
  { key: "pending", label: "Order placed" },
  { key: "confirmed", label: "Confirmed" },
  { key: "processing", label: "Quality check & dispatch prep" },
  { key: "shipped", label: "In transit" },
  { key: "out_for_delivery", label: "Out for delivery" },
  { key: "delivered", label: "Delivered" },
];

export default function OrderDetails() {
  const { id } = useParams();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [cancelling, setCancelling] = useState(false);
  const [downloadingInvoice, setDownloadingInvoice] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [cancelMessage, setCancelMessage] = useState("");
  const [cancelError, setCancelError] = useState("");

  usePageTitle(order?.orderNumber || "Order Details");

  // LOAD ORDER
  const loadOrder = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await getOrderById(id);
      setOrder(response?.order || response);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Could not load order details."
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  // FETCH ORDER ON PAGE LOAD
  useEffect(() => {
    let ignore = false;

    async function fetchOrder() {
      try {
        const response = await getOrderById(id);

        if (!ignore) {
          setOrder(response?.order || response);
          setError(null);
        }
      } catch (err) {
        if (!ignore) {
          setError(
            err.response?.data?.message ||
              err.message ||
              "Could not load order details."
          );
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    fetchOrder();

    return () => {
      ignore = true;
    };
  }, [id]);

  // CANCEL CUSTOMER ORDER
  const handleCancelOrder = async () => {
    if (!order || cancelling) return;

    const currentStatus = String(
      order.orderStatus || "pending"
    ).toLowerCase();

    const currentPaymentStatus = String(
      order.paymentStatus || "pending"
    ).toUpperCase();

    const canCancel =
      ["pending", "confirmed"].includes(currentStatus) &&
      currentPaymentStatus !== "PAID";

    if (!canCancel) {
      setCancelError(
        "This order is no longer eligible for cancellation."
      );
      setConfirmCancelOpen(false);
      return;
    }

    setCancelling(true);
    setCancelError("");
    setCancelMessage("");

    try {
      await cancelOrder(id);

      // Fetch the latest order from the backend.
      const response = await getOrderById(id);
      const updatedOrder = response?.order || response;

      setOrder(updatedOrder);
      setConfirmCancelOpen(false);
      setCancelMessage("Your order has been cancelled successfully.");
    } catch (err) {
      setCancelError(
        err.response?.data?.message ||
          err.message ||
          "Unable to cancel this order. Please try again."
      );
      setConfirmCancelOpen(false);
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <SkeletonBlock className="h-24 w-full" />
        <SkeletonBlock className="h-48 w-full" />
      </div>
    );
  }

  if (error) {
    return <ErrorState message={error} onRetry={loadOrder} />;
  }

  if (!order) {
    return (
      <ErrorState
        message="Order details could not be found."
        onRetry={loadOrder}
      />
    );
  }

  const orderStatus = String(
    order.orderStatus || "pending"
  ).toLowerCase();

  const paymentStatus = String(
    order.paymentStatus || "pending"
  ).toUpperCase();

  const paymentMethod = String(
    order.paymentMethod || ""
  ).toUpperCase();

  const isCancelled = orderStatus === "cancelled";

  // Customers can cancel pending or confirmed unpaid orders.
  const canCancelOrder =
    ["pending", "confirmed"].includes(orderStatus) &&
    paymentStatus !== "PAID";

  const currentIdx = TIMELINE_STEPS.findIndex(
    (step) => step.key === orderStatus
  );

  const shippingAddress = order.shippingAddress || {};

  const subtotal = Number(order.subtotal || 0);

  const shippingFee = Number(
    order.shippingFee ?? order.deliveryCharge ?? 0
  );

  const discount = Number(order.discount || 0);
  const totalAmount = Number(order.totalAmount || 0);

  const handleDownloadInvoice = async () => {
    if (!order?._id || downloadingInvoice) return;
    setDownloadingInvoice(true);
    try {
      await downloadOrderInvoice(order._id, order.orderNumber);
      toast.success("Invoice downloaded");
    } catch (err) {
      toast.error(
        err.response?.data?.message ||
          err.message ||
          "Could not download invoice."
      );
    } finally {
      setDownloadingInvoice(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/account/orders"
          className="inline-flex min-h-[44px] items-center gap-1.5 text-[15px] font-medium text-primary hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to my orders
        </Link>

        <button
          type="button"
          onClick={handleDownloadInvoice}
          disabled={downloadingInvoice}
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[10px] border border-primary bg-white px-4 py-2 text-[14px] font-medium text-primary transition-colors hover:bg-surface-alt disabled:cursor-not-allowed disabled:opacity-55"
        >
          {downloadingInvoice ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Download className="h-4 w-4" aria-hidden="true" />
          )}
          {downloadingInvoice ? "Preparing PDF..." : "Download Invoice"}
        </button>
      </div>

      <div className="rounded-[16px] border border-border bg-white p-5 shadow-[0_6px_24px_rgba(16,32,45,0.06)] sm:p-6">
        {/* ORDER HEADER */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
          <div className="min-w-0">
            <p className="text-[14px] font-medium text-accent-text">
              Order Reference
            </p>

            <h2 className="mt-1 break-all font-serif text-2xl font-semibold text-ink">
              {order.orderNumber || order._id}
            </h2>

            <p className="mt-1 text-[14px] text-muted">
              Placed on{" "}
              {order.createdAt
                ? formatDate(order.createdAt, {
                    includeTime: true,
                  })
                : "Date unavailable"}
            </p>
          </div>

          <div className="text-left sm:text-right">
            <span
              className={`inline-block rounded-[6px] px-3 py-1 text-[13px] font-semibold ${getOrderStatusBadgeClass(
                orderStatus
              )}`}
            >
              {formatOrderStatus(orderStatus)}
            </span>

            <p className="mt-1.5 text-[14px] text-muted">
              Payment: {paymentMethod || "N/A"} ({paymentStatus})
            </p>
          </div>
        </div>

        {/* DELIVERY TIMELINE */}
        <div className="py-6">
          <h3 className="mb-4 text-[14px] font-semibold text-muted">
            Delivery Progress
          </h3>

          {isCancelled ? (
            <div className="flex items-center gap-3 rounded-[10px] border border-sale/25 bg-sale/5 p-4 text-[15px] text-sale">
              <XCircle className="h-5 w-5 shrink-0" />
              <div>
                <p className="font-medium">
                  This order was cancelled.
                </p>
                {order.refundStatus && order.refundStatus !== "NONE" && (
                  <p className="mt-1 text-[14px]">
                    Refund status: {order.refundStatus}
                    {order.refundAmount > 0
                      ? ` (${formatCurrency(order.refundAmount)})`
                      : ""}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <ol className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {TIMELINE_STEPS.map((step, idx) => {
                const completed = currentIdx >= 0 && idx <= currentIdx;
                const isCurrent = idx === currentIdx;

                return (
                  <li
                    key={step.key}
                    className={`relative flex items-start gap-3 rounded-[10px] border p-3 sm:flex-col sm:gap-2 ${
                      isCurrent
                        ? "border-primary/40 bg-primary/[0.04]"
                        : completed
                          ? "border-primary/25 bg-surface-alt"
                          : "border-border bg-white"
                    }`}
                  >
                    {completed ? (
                      <CheckCircle2
                        className={`h-5 w-5 shrink-0 ${
                          isCurrent ? "text-primary" : "text-accent-text"
                        }`}
                      />
                    ) : (
                      <Circle className="h-5 w-5 shrink-0 text-border" />
                    )}

                    <div>
                      <span
                        className={`block text-[14px] font-semibold ${
                          completed ? "text-ink" : "text-muted"
                        }`}
                      >
                        {step.label}
                      </span>
                      {isCurrent && (
                        <span className="mt-0.5 block text-[13px] font-medium text-primary">
                          Current stage
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        {/* ORDERED ITEMS */}
        <div className="border-t border-border pt-5">
          <h3 className="mb-3 text-[14px] font-semibold text-muted">
            Items
          </h3>

          <ul className="divide-y divide-border">
            {order.items?.map((item, idx) => {
              const product = item.product || item.productId || {};

              const productName =
                item.name ||
                item.productName ||
                product.name ||
                "Product";

              const productId =
                typeof item.productId === "string"
                  ? item.productId
                  : product._id || product.id;

              const image =
                item.image ||
                item.images?.[0]?.url ||
                item.images?.[0] ||
                product.images?.[0]?.url ||
                product.images?.[0] ||
                "";

              const price = Number(
                item.price ??
                  item.unitPrice ??
                  item.priceAtPurchase ??
                  product.price ??
                  0
              );

              const quantity = Number(item.quantity || 1);

              const lineTotal = Number(
                item.lineTotal ?? price * quantity
              );

              return (
                <li
                  key={item._id || productId || idx}
                  className="flex items-center gap-4 py-3"
                >
                  <div className="w-16 shrink-0">
                    <ProductImage
                      src={image}
                      alt={productName}
                      aspectClass="aspect-square"
                      paddingClass="p-1.5"
                      size="sm"
                      className="rounded-[6px]"
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    {productId ? (
                      <Link
                        to={`/products/${productId}`}
                        className="block truncate text-sm font-semibold text-ink hover:text-primary"
                      >
                        {productName}
                      </Link>
                    ) : (
                      <p className="truncate text-sm font-semibold text-ink">
                        {productName}
                      </p>
                    )}

                    <p className="text-xs text-muted">
                      Qty {quantity} × {formatCurrency(price)}
                    </p>
                  </div>

                  <span className="text-sm font-bold text-ink">
                    {formatCurrency(lineTotal)}
                  </span>
                </li>
              );
            })}

            {!order.items?.length && (
              <li className="py-4 text-sm text-muted">
                No item details are available for this order.
              </li>
            )}
          </ul>
        </div>

        {/* SHIPPING ADDRESS AND PAYMENT BREAKDOWN */}
        <div className="mt-6 grid grid-cols-1 gap-6 border-t border-border pt-6 sm:grid-cols-2">
          <div className="min-w-0">
            <h3 className="text-[14px] font-semibold text-muted">
              Shipping Address
            </h3>

            {shippingAddress && (
              <div className="mt-2 text-[15px] text-ink">
                <p className="font-semibold">
                  {shippingAddress.fullName || "Name unavailable"}
                </p>

                <p className="text-muted">
                  {shippingAddress.addressLine ||
                    shippingAddress.line1 ||
                    ""}
                  {shippingAddress.landmark ||
                  shippingAddress.line2
                    ? `, ${
                        shippingAddress.landmark ||
                        shippingAddress.line2
                      }`
                    : ""}
                </p>

                <p className="text-muted">
                  {shippingAddress.city || ""}
                  {shippingAddress.state
                    ? `, ${shippingAddress.state}`
                    : ""}
                  {shippingAddress.postalCode ||
                  shippingAddress.pincode
                    ? ` — ${
                        shippingAddress.postalCode ||
                        shippingAddress.pincode
                      }`
                    : ""}
                </p>

                {shippingAddress.phone && (
                  <p className="mt-1 text-[14px] text-muted">
                    Phone: {shippingAddress.phone}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="min-w-0">
            <h3 className="text-[14px] font-semibold text-muted">
              Payment Breakdown
            </h3>

            <dl className="mt-2 space-y-2 text-[15px]">
              <div className="flex justify-between">
                <dt className="text-muted">Subtotal</dt>
                <dd className="text-ink tabular-nums">
                  {formatCurrency(subtotal)}
                </dd>
              </div>

              {discount > 0 && (
                <div className="flex justify-between text-primary">
                  <dt>
                    Discount ({order.couponCode || "Coupon"})
                  </dt>
                  <dd className="tabular-nums">−{formatCurrency(discount)}</dd>
                </div>
              )}

              <div className="flex justify-between">
                <dt className="text-muted">Delivery</dt>
                <dd className="text-ink tabular-nums">
                  {shippingFee === 0
                    ? "Complimentary"
                    : formatCurrency(shippingFee)}
                </dd>
              </div>

              <div className="flex justify-between border-t border-border pt-2 font-semibold text-ink">
                <dt>Total</dt>
                <dd className="tabular-nums">{formatCurrency(totalAmount)}</dd>
              </div>
            </dl>
          </div>
        </div>

        {/* CANCELLATION FEEDBACK */}
        {cancelMessage && (
          <div className="mt-6 flex items-center gap-2 rounded-[8px] border border-success/20 bg-success/10 p-3 text-sm text-success">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            {cancelMessage}
          </div>
        )}

        {cancelError && (
          <div className="mt-6 flex items-center gap-2 rounded-[8px] border border-sale/25 bg-sale/5 p-3 text-sm text-sale">
            <XCircle className="h-5 w-5 shrink-0" />
            {cancelError}
          </div>
        )}

        {/* CANCEL ORDER BUTTON */}
        {canCancelOrder && (
          <div className="mt-6 border-t border-border pt-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[15px] font-semibold text-ink">
                  Need to cancel this order?
                </p>
                <p className="mt-1 text-[14px] text-muted">
                  You can cancel before the order enters processing.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setConfirmCancelOpen(true)}
                disabled={cancelling}
                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-border bg-white px-5 py-3 text-[14px] font-medium text-ink transition-all duration-200 hover:border-accent hover:bg-surface-alt disabled:cursor-not-allowed disabled:opacity-50"
              >
                {cancelling ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Cancelling...
                  </>
                ) : (
                  <>
                    <Ban className="h-4 w-4" />
                    Cancel Order
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        isOpen={confirmCancelOpen}
        onClose={() => {
          if (!cancelling) setConfirmCancelOpen(false);
        }}
        onConfirm={handleCancelOrder}
        isLoading={cancelling}
        title="Cancel order"
        message={`Are you sure you want to cancel order ${order.orderNumber || order._id}? Any reserved stock and coupon will be released.`}
        confirmLabel="Yes, cancel order"
      />
    </div>
  );
}
