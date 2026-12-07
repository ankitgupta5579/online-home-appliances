import { formatCurrency } from "../../utils/formatCurrency";
import Button from "../common/Button";
import { SkeletonBlock } from "../common/Loader";

export default function OrderSummary({
  items = [],
  preview,
  previewLoading,
  onPlaceOrder,
  placingOrder,
  disabled
}) {
  return (
    <div className="rounded-[12px] border border-bone bg-surface p-6 space-y-5">

      <h2 className="font-serif text-xl font-semibold text-ink">
        Order Summary
      </h2>

      <ul className="max-h-64 space-y-3 overflow-y-auto divide-y divide-bone/60 pr-1">
        {items.map((item) => (
          <li
            key={item._id}
            className="flex items-start justify-between gap-3 pt-3 first:pt-0 text-sm"
          >
            <div className="min-w-0">
              <p className="truncate font-medium text-ink">
                {item.name}
              </p>

              <p className="text-xs text-muted">
                Qty: {item.quantity}
              </p>
            </div>

            <span className="shrink-0 font-medium text-ink">
              {formatCurrency(item.price * item.quantity)}
            </span>
          </li>
        ))}
      </ul>

      {previewLoading || !preview ? (
        <div className="space-y-2.5 border-t border-bone pt-4">
          <SkeletonBlock className="h-4 w-full" />
          <SkeletonBlock className="h-4 w-3/4" />
          <SkeletonBlock className="h-6 w-full" />
        </div>
      ) : (
        <dl className="space-y-2.5 border-t border-bone pt-4 text-sm">

          <div className="flex items-center justify-between">
            <dt className="text-muted">Subtotal</dt>
            <dd className="font-medium text-ink">
              {formatCurrency(preview.subtotal)}
            </dd>
          </div>

          {preview.discount > 0 && (
            <div className="flex items-center justify-between text-success">
              <dt>Discount</dt>
              <dd className="font-medium">
                −{formatCurrency(preview.discount)}
              </dd>
            </div>
          )}

          <div className="flex items-center justify-between">
            <dt className="text-muted">Delivery</dt>
            <dd className="font-medium text-ink">
              {preview.deliveryCharge === 0 ? (
                <span className="text-success">
                  Complimentary
                </span>
              ) : (
                formatCurrency(preview.deliveryCharge)
              )}
            </dd>
          </div>

          <div className="flex items-center justify-between border-t border-bone pt-3 text-base font-bold text-ink">
            <dt>Payable Amount</dt>
            <dd>
              {formatCurrency(preview.totalAmount)}
            </dd>
          </div>

        </dl>
      )}

      <Button
        variant="primary"
        size="lg"
        className="w-full"
        disabled={
          disabled ||
          previewLoading ||
          !preview ||
          placingOrder
        }
        isLoading={placingOrder}
        onClick={onPlaceOrder}
      >
        Place order
      </Button>

    </div>
  );
}
