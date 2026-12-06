import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { formatCurrency } from "../../utils/formatCurrency";
import CouponInput from "./CouponInput";
import Button from "../common/Button";

export default function CartSummary({
  subtotal,
  discount,
  deliveryCharge,
  estimatedTotal,
  appliedCoupon,
  onApplyCoupon,
  onRemoveCoupon,
}) {
  return (
    <div className="rounded-[12px] border border-bone bg-surface p-6 space-y-5">
      <h2 className="font-serif text-xl font-semibold text-ink">Order Summary</h2>

      <CouponInput
        appliedCoupon={appliedCoupon}
        onApply={onApplyCoupon}
        onRemove={onRemoveCoupon}
        disabled={subtotal === 0}
      />

      <dl className="space-y-3 border-t border-bone pt-4 text-sm">
        <div className="flex items-center justify-between">
          <dt className="text-muted">Subtotal</dt>
          <dd className="font-medium text-ink">{formatCurrency(subtotal)}</dd>
        </div>

        {discount > 0 && (
          <div className="flex items-center justify-between text-success">
            <dt>Coupon discount</dt>
            <dd className="font-medium">−{formatCurrency(discount)}</dd>
          </div>
        )}

        <div className="flex items-center justify-between">
          <dt className="text-muted">Delivery</dt>
          <dd className="font-medium text-ink">
            {deliveryCharge === 0 ? (
              <span className="text-success">Complimentary</span>
            ) : (
              formatCurrency(deliveryCharge)
            )}
          </dd>
        </div>

        <div className="flex items-center justify-between border-t border-bone pt-3 text-base font-bold text-ink">
          <dt>Estimated Total</dt>
          <dd>{formatCurrency(estimatedTotal)}</dd>
        </div>
      </dl>

      <p className="text-[11px] text-muted">
        Final payable amount is confirmed by the server during checkout.
      </p>

      <div className="space-y-2.5">
        <Link to="/checkout" className="block">
          <Button variant="primary" size="lg" className="w-full">
            Proceed to checkout
            <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
        <Link to="/products" className="block">
          <Button variant="secondary" size="md" className="w-full">
            Continue shopping
          </Button>
        </Link>
      </div>
    </div>
  );
}
