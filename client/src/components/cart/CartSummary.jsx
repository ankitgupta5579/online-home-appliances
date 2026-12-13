import { Link } from "react-router-dom";
import { ArrowRight, Lock } from "lucide-react";
import { formatCurrency } from "../../utils/formatCurrency";
import CouponInput from "./CouponInput";
import Button from "../common/Button";

export default function CartSummary({
  subtotal,
  productSavings = 0,
  discount = 0,
  deliveryCharge,
  estimatedTotal,
  appliedCoupon,
  onApplyCoupon,
  onRemoveCoupon,
}) {
  const combinedSavings = Math.max(0, Number(productSavings || 0) + Number(discount || 0));

  return (
    <div className="space-y-5 rounded-[16px] border border-border bg-white p-6 shadow-[0_6px_24px_rgba(16,32,45,0.06)]">
      <h2 className="font-serif text-[24px] font-semibold text-primary">
        Order Summary
      </h2>

      <CouponInput
        appliedCoupon={appliedCoupon}
        onApply={onApplyCoupon}
        onRemove={onRemoveCoupon}
        disabled={subtotal === 0}
      />

      <dl className="space-y-3 border-t border-border pt-4 text-[15px]">
        <div className="flex items-center justify-between">
          <dt className="text-muted">Subtotal</dt>
          <dd className="font-medium text-ink tabular-nums">
            {formatCurrency(subtotal)}
          </dd>
        </div>

        {discount > 0 && (
          <div className="flex items-center justify-between text-ink">
            <dt>Coupon discount</dt>
            <dd className="font-medium text-primary tabular-nums">
              −{formatCurrency(discount)}
            </dd>
          </div>
        )}

        <div className="flex items-center justify-between">
          <dt className="text-muted">Delivery</dt>
          <dd className="font-medium text-ink tabular-nums">
            {deliveryCharge === 0 ? (
              <span className="text-primary">Complimentary</span>
            ) : (
              formatCurrency(deliveryCharge)
            )}
          </dd>
        </div>

        {combinedSavings > 0 && (
          <div className="flex items-center justify-between rounded-[8px] border border-border bg-surface-alt px-3 py-2 text-[15px] font-semibold text-success">
            <dt>You save</dt>
            <dd className="tabular-nums">{formatCurrency(combinedSavings)}</dd>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-border pt-3 text-[18px] font-semibold text-ink">
          <dt>Estimated Total</dt>
          <dd className="tabular-nums">{formatCurrency(estimatedTotal)}</dd>
        </div>
      </dl>

      <p className="text-[14px] text-muted">
        Final payable amount is verified by the server during checkout.
      </p>

      <div className="space-y-2.5">
        <Link to="/checkout" className="block">
          <Button variant="primary" size="lg" className="min-h-[48px] w-full">
            Proceed to checkout
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </Link>
        <Link to="/products" className="block">
          <Button variant="secondary" size="md" className="w-full">
            Continue shopping
          </Button>
        </Link>
      </div>

      <p className="flex items-center justify-center gap-2 text-[14px] text-muted">
        <Lock className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
        <span>Secure payment by Razorpay</span>
      </p>
    </div>
  );
}
