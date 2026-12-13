import { ShoppingBag } from "lucide-react";
import { useCart } from "../hooks/useCart";
import { usePageTitle } from "../utils/usePageTitle";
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
    appliedCoupon,
    couponDiscount,
    estimatedDelivery,
    estimatedTotal,
    updateQuantity,
    removeItem,
    applyCoupon,
    removeCoupon,
  } = useCart();

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-12">
      <div className="mb-4">
        <BackToHomeButton />
      </div>
      <div className="mb-8 border-b border-bone pb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
          Your Selection
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-ink">
          Shopping Cart ({itemCount})
        </h1>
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
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            {items.map((item) => (
              <CartItem
                key={item._id}
                item={item}
                onUpdateQuantity={updateQuantity}
                onRemove={removeItem}
              />
            ))}
          </div>

          <div className="lg:col-span-4">
            <div className="sticky top-28">
              <CartSummary
                subtotal={subtotal}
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
      )}
    </div>
  );
}
