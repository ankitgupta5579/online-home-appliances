import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Sparkles, Tag } from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { getAvailableCoupons } from "../../services/couponService";
import { formatCurrency } from "../../utils/formatCurrency";

function formatOfferLabel(coupon) {
  if (!coupon) return "";
  if (coupon.discountType === "percent") {
    const capText = coupon.maxDiscount
      ? ` (up to ${formatCurrency(coupon.maxDiscount)})`
      : "";
    return `${coupon.value}% off${capText}`;
  }
  return `Flat ${formatCurrency(coupon.value)} off`;
}

export default function CouponSuggestions({
  subtotal = 0,
  appliedCode = "",
  onSelectCoupon,
  disabled = false,
}) {
  const { user, isAuthenticated } = useAuth();
  const scopeKey = isAuthenticated
    ? user?._id || user?.id || user?.email || "member"
    : "guest";
  const [state, setState] = useState({ scopeKey: null, coupons: [] });

  useEffect(() => {
    let ignore = false;

    getAvailableCoupons()
      .then((list) => {
        if (!ignore) {
          setState({
            scopeKey,
            coupons: Array.isArray(list) ? list : [],
          });
        }
      })
      .catch(() => {
        if (!ignore) {
          setState({ scopeKey, coupons: [] });
        }
      });

    return () => {
      ignore = true;
    };
  }, [scopeKey]);

  const coupons = state.scopeKey === scopeKey ? state.coupons : [];

  const visibleCoupons = coupons
    .filter((coupon) => coupon.code !== appliedCode)
    .sort((a, b) => Number(Boolean(a.alreadyUsed)) - Number(Boolean(b.alreadyUsed)))
    .slice(0, 4);

  if (visibleCoupons.length === 0) {
    return null;
  }

  return (
    <div className="mt-4 border-t border-border pt-3.5">
      <p className="flex items-center gap-1.5 text-[14px] font-medium text-muted">
        <Sparkles className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
        <span>Available offers</span>
      </p>

      <div className="mt-2.5 space-y-2">
        {visibleCoupons.map((coupon) => {
          const minOrder = Number(coupon.minOrderAmount || 0);
          const alreadyUsed = Boolean(coupon.alreadyUsed);
          const eligible = !alreadyUsed && subtotal > 0 && subtotal >= minOrder;
          const amountNeeded = Math.max(0, minOrder - subtotal);

          return (
            <div
              key={coupon._id || coupon.code}
              className="flex items-center justify-between gap-2.5 rounded-[10px] border border-border bg-surface-alt px-3 py-2.5"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded border border-accent/60 bg-white px-2 py-0.5 text-[14px] font-semibold tracking-wide text-primary">
                    <Tag className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                    {coupon.code}
                  </span>
                  <span className="text-[14px] font-semibold text-primary">
                    {formatOfferLabel(coupon)}
                  </span>
                </div>

                <p className="mt-1 truncate text-[14px] text-muted">
                  {minOrder > 0
                    ? `Min. order ${formatCurrency(minOrder)}`
                    : coupon.description}
                  {coupon.description && minOrder > 0
                    ? ` · ${coupon.description}`
                    : ""}
                </p>
              </div>

              {alreadyUsed ? (
                <span className="shrink-0 rounded-[6px] border border-border bg-white px-2.5 py-1 text-[14px] font-medium text-muted">
                  Already used
                </span>
              ) : !isAuthenticated ? (
                <Link
                  to="/login"
                  state={{ from: "/cart" }}
                  className="inline-flex min-h-[44px] shrink-0 items-center text-[14px] font-semibold text-primary hover:underline"
                >
                  Sign in to apply
                </Link>
              ) : eligible ? (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onSelectCoupon(coupon.code)}
                  className="min-h-[44px] shrink-0 cursor-pointer rounded-[8px] border border-primary bg-white px-3.5 text-[14px] font-semibold text-primary transition-colors hover:bg-primary hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Apply
                </button>
              ) : (
                <span className="shrink-0 text-right text-[14px] font-medium text-muted tabular-nums">
                  Add {formatCurrency(amountNeeded)}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
