import { ShoppingBag, Truck } from "lucide-react";
import { useCart } from "../hooks/useCart";
import { usePageTitle } from "../utils/usePageTitle";
import { formatCurrency } from "../utils/formatCurrency";
import { FREE_DELIVERY_THRESHOLD } from "../config/storefront";
import CartItem from "../components/cart/CartItem";
import CartSummary from "../components/cart/CartSummary";
import EmptyState from "../components/common/EmptyState";
import BackToHomeButton from "../components/common/BackToHomeButton";

export default function Cart() {
  usePageTitle("Shopping Cart");
  const {
    items,
    itemCount,
    subtotal,
    totalSavings,
    appliedCoupon,
    couponDiscount,
    estimatedDelivery,
    estimatedTotal,
    updateQuantity,
    removeItem,
    applyCoupon,
    removeCoupon,
  } = useCart();

  const remainingForFreeDelivery = Math.max(
    0,
    FREE_DELIVERY_THRESHOLD - subtotal
  );
  const deliveryProgress =
    subtotal > 0
      ? Math.min(100, Math.round((subtotal / FREE_DELIVERY_THRESHOLD) * 100))
      : 0;

  return (
    <div className="mx-auto max-w-7xl px-4 pt-8 pb-24 sm:px-6 sm:py-12 lg:py-16">
      <div className="mb-4">
        <BackToHomeButton />
      </div>
      <div className="mb-8 border-b border-border pb-6">
        <h1 className="font-serif text-[clamp(2rem,3.8vw,3rem)] font-semibold leading-[1.1] text-ink">
          Shopping Cart ({itemCount})
        </h1>
        <p className="mt-2 text-[15px] text-muted">
          Review your appliances, check delivery eligibility, and apply coupon codes before checkout.
        </p>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title="Your shopping cart is empty"
          description="Explore our curated refrigerators, washing machines, air conditioners, and kitchen appliances to get started."
          actionLabel="Explore appliances"
          actionTo="/products"
        />
      ) : (
        <div className="space-y-6">
          {/* Free-Delivery Progress Bar */}
          <div className="rounded-[16px] border border-border bg-white p-5 shadow-[0_6px_24px_rgba(16,32,45,0.06)]">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[15px]">
              <div className="flex items-center gap-2.5 font-medium text-ink">
                <Truck
                  className={`h-5 w-5 shrink-0 ${
                    remainingForFreeDelivery === 0 ? "text-primary" : "text-accent"
                  }`}
                  aria-hidden="true"
                />
                {remainingForFreeDelivery > 0 ? (
                  <span>
                    Add{" "}
                    <strong className="font-semibold text-primary tabular-nums">
                      {formatCurrency(remainingForFreeDelivery)}
                    </strong>{" "}
                    more for free delivery
                  </span>
                ) : (
                  <span className="font-semibold text-primary">
                    Free delivery unlocked
                  </span>
                )}
              </div>
              <span className="text-[14px] text-muted tabular-nums">
                {deliveryProgress}% of {formatCurrency(FREE_DELIVERY_THRESHOLD)}
              </span>
            </div>
            <div
              className="mt-3 h-2 w-full overflow-hidden rounded-full bg-border"
              role="progressbar"
              aria-valuenow={deliveryProgress}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Free delivery progress"
            >
              <div
                className={`h-full transition-all duration-300 ${
                  remainingForFreeDelivery === 0 ? "bg-primary" : "bg-accent"
                }`}
                style={{ width: `${deliveryProgress}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="min-w-0 space-y-4 lg:col-span-8">
              {items.map((item) => (
                <CartItem
                  key={item._id}
                  item={item}
                  onUpdateQuantity={updateQuantity}
                  onRemove={removeItem}
                />
              ))}
            </div>

            <div className="min-w-0 lg:col-span-4">
              <div className="sticky top-28">
                <CartSummary
                  subtotal={subtotal}
                  productSavings={totalSavings}
                  discount={couponDiscount}
                  deliveryCharge={estimatedDelivery}
                  estimatedTotal={estimatedTotal}
                  appliedCoupon={appliedCoupon}
                  onApplyCoupon={applyCoupon}
                  onRemoveCoupon={removeCoupon}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
