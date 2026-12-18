import { Lock } from "lucide-react";
import { formatCurrency } from "../../utils/formatCurrency";
import Button from "../common/Button";
import { SkeletonBlock } from "../common/Loader";

export default function OrderSummary({
  items = [],
  preview,
  previewLoading,
  previewError = null,
  onRetryPreview,
  onPlaceOrder,
  placingOrder,
  disabled,
  paymentMethod = "razorpay",
  hasPendingOrder = false,
}) {
  const productSavings = items.reduce((sum, item) => {
    const mrp = Number(item.originalPrice || 0);
    const price = Number(item.price || 0);
    if (mrp > price) {
      return sum + (mrp - price) * item.quantity;
    }
    return sum;
  }, 0);

  const combinedSavings =
    productSavings + Number(preview?.discount || 0);

  return (
    <div className="space-y-5 rounded-[16px] border border-border bg-white p-6 shadow-[0_6px_24px_rgba(16,32,45,0.06)]">
      <h2 className="font-serif text-[24px] font-semibold text-ink">
        Order Summary
      </h2>

      <ul className="max-h-64 divide-y divide-border/70 space-y-3 overflow-y-auto pr-1">
        {items.map((item) => (
          <li
            key={item._id}
            className="flex items-start justify-between gap-3 pt-3 first:pt-0 text-[15px]"
          >
            <div className="min-w-0">
              <p className="truncate font-medium text-ink">{item.name}</p>
              <p className="text-[14px] text-muted tabular-nums">
                Qty: {item.quantity}
              </p>
            </div>
            <span className="shrink-0 font-semibold text-ink tabular-nums">
              {formatCurrency(item.price * item.quantity)}
            </span>
          </li>
        ))}
      </ul>

      {previewLoading ? (
        <div className="space-y-2.5 border-t border-border pt-4">
          <SkeletonBlock className="h-4 w-full" />
          <SkeletonBlock className="h-4 w-3/4" />
          <SkeletonBlock className="h-6 w-full" />
        </div>
      ) : previewError || !preview ? (
        <div className="space-y-3 border-t border-border pt-4 text-[14px]">
          <p className="text-sale">
            {previewError || "Could not load your order summary."}
          </p>
          {typeof onRetryPreview === "function" && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onRetryPreview}
            >
              Retry calculation
            </Button>
          )}
        </div>
      ) : (
        <dl className="space-y-2.5 border-t border-border pt-4 text-[15px]">
          <div className="flex items-center justify-between">
            <dt className="text-muted">Subtotal</dt>
            <dd className="font-medium text-ink tabular-nums">
              {formatCurrency(preview.subtotal)}
            </dd>
          </div>

          {preview.discount > 0 && (
            <div className="flex items-center justify-between text-primary">
              <dt>Coupon discount</dt>
              <dd className="font-medium tabular-nums">
                −{formatCurrency(preview.discount)}
              </dd>
            </div>
          )}

          <div className="flex items-center justify-between">
            <dt className="text-muted">Delivery</dt>
            <dd className="font-medium text-ink tabular-nums">
              {preview.deliveryCharge === 0 ? (
                <span className="text-primary">Complimentary</span>
              ) : (
                formatCurrency(preview.deliveryCharge)
              )}
            </dd>
          </div>

          {combinedSavings > 0 && (
            <div className="flex items-center justify-between rounded-[8px] border border-border bg-surface-alt px-3 py-2 text-[15px] font-semibold text-success">
              <dt>You save</dt>
              <dd className="tabular-nums">
                {formatCurrency(combinedSavings)}
              </dd>
            </div>
          )}

          <div className="flex items-center justify-between border-t border-border pt-3 text-[18px] font-semibold text-ink">
            <dt>Payable Amount</dt>
            <dd className="tabular-nums">
              {formatCurrency(preview.totalAmount)}
            </dd>
          </div>
          {preview.couponError && (
            <p role="alert" className="text-[14px] font-medium text-sale">
              {preview.couponError}
            </p>
          )}
        </dl>
      )}

      <div className="space-y-2.5">
        <Button
          variant="primary"
          size="lg"
          className="min-h-[52px] w-full"
          disabled={
            disabled || previewLoading || !preview || placingOrder
          }
          isLoading={placingOrder}
          onClick={onPlaceOrder}
        >
          {paymentMethod === "razorpay"
            ? hasPendingOrder
              ? "Retry Razorpay payment"
              : "Pay & place order"
            : "Place order"}
        </Button>

        <p className="flex items-center justify-center gap-2 text-[14px] text-muted">
          <Lock className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
          <span>Secure payment by Razorpay</span>
        </p>
      </div>
    </div>
  );
}
