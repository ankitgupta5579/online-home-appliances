import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, ShoppingBag, Trash2, X } from "lucide-react";
import { useCart } from "../../hooks/useCart";
import { formatCurrency } from "../../utils/formatCurrency";
import { FREE_DELIVERY_THRESHOLD } from "../../config/storefront";
import ProductImage from "../common/ProductImage";
import Button from "../common/Button";

export default function MiniCartDrawer() {
  const {
    items,
    itemCount,
    subtotal,
    totalSavings,
    miniCartOpen,
    lastAddedProduct,
    closeMiniCart,
    removeItem,
  } = useCart();

  useEffect(() => {
    if (!miniCartOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        closeMiniCart();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [miniCartOpen, closeMiniCart]);

  if (!miniCartOpen) return null;

  const remainingForFreeDelivery = Math.max(
    0,
    FREE_DELIVERY_THRESHOLD - subtotal
  );

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-navy-deep/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping cart preview"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeMiniCart();
      }}
    >
      <aside className="flex h-full w-full max-w-md flex-col border-l border-border bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border bg-navy px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-gold-light" aria-hidden="true" />
            <div>
              <p className="font-serif text-[20px] font-semibold leading-tight text-white">
                Added to cart
              </p>
              <p className="text-[14px] text-white/90 tabular-nums">
                {itemCount} {itemCount === 1 ? "item" : "items"} in your cart
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeMiniCart}
            aria-label="Close cart preview"
            className="flex h-11 w-11 min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-[8px] text-white transition-colors hover:bg-navy-deep"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Highlight newly added product */}
        {lastAddedProduct && (
          <div className="border-b border-border bg-surface-alt px-5 py-3">
            <p className="text-[14px] font-medium text-ink">
              Just added:{" "}
              <span className="font-semibold text-navy">
                {lastAddedProduct.name}
              </span>
            </p>
          </div>
        )}

        {/* Free delivery status */}
        <div className="border-b border-border bg-white px-5 py-3 text-[14px]">
          {remainingForFreeDelivery > 0 ? (
            <p className="text-ink">
              Add{" "}
              <span className="font-semibold text-navy tabular-nums">
                {formatCurrency(remainingForFreeDelivery)}
              </span>{" "}
              more for free delivery
            </p>
          ) : (
            <p className="font-medium text-success">
              Free delivery unlocked on your order
            </p>
          )}
        </div>

        {/* Cart items */}
        <div className="flex-1 overflow-y-auto p-5">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <ShoppingBag className="h-8 w-8 text-muted" aria-hidden="true" />
              <p className="mt-3 text-[16px] font-medium text-ink">
                Your cart is empty
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {items.map((item) => (
                <li
                  key={item._id}
                  className="flex items-start gap-3.5 rounded-[16px] border border-border bg-white p-3.5 shadow-[0_6px_24px_rgba(17,26,44,0.06)]"
                >
                  <Link
                    to={`/products/${item._id}`}
                    onClick={closeMiniCart}
                    className="w-16 shrink-0"
                  >
                    <ProductImage
                      src={item.image}
                      alt={item.name}
                      aspectClass="aspect-[4/5]"
                      paddingClass="p-1.5"
                      bgClass="bg-white"
                      width={96}
                      height={120}
                      size="sm"
                      className="rounded-[8px] border border-border"
                    />
                  </Link>
                  <div className="min-w-0 flex-1">
                    {item.brand && (
                      <p className="text-[13px] font-semibold uppercase tracking-[0.12em] text-gold-text">
                        {item.brand}
                      </p>
                    )}
                    <Link
                      to={`/products/${item._id}`}
                      onClick={closeMiniCart}
                      className="mt-0.5 line-clamp-2 text-[15px] font-semibold leading-snug text-ink hover:text-navy"
                    >
                      {item.name}
                    </Link>
                    <div className="mt-1.5 flex items-center justify-between gap-2 text-[14px]">
                      <span className="text-muted tabular-nums">
                        Qty: {item.quantity}
                      </span>
                      <span className="font-bold text-ink tabular-nums">
                        {formatCurrency(item.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem(item._id)}
                    aria-label={`Remove ${item.name} from cart`}
                    className="flex h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[8px] text-muted transition-colors hover:bg-surface-alt hover:text-sale"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Footer actions */}
        <div className="space-y-4 border-t border-border bg-white p-5 pb-6">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[16px]">
              <span className="font-medium text-muted">Subtotal</span>
              <span className="font-sans text-[22px] font-bold text-ink tabular-nums">
                {formatCurrency(subtotal)}
              </span>
            </div>
            {totalSavings > 0 && (
              <div className="flex items-center justify-between text-[15px] font-medium text-success tabular-nums">
                <span>Total savings</span>
                <span>{formatCurrency(totalSavings)}</span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Link to="/cart" onClick={closeMiniCart} className="block">
              <Button
                variant="secondary"
                size="lg"
                className="min-h-[48px] w-full"
              >
                View cart
              </Button>
            </Link>
            <Link to="/checkout" onClick={closeMiniCart} className="block">
              <Button
                variant="primary"
                size="lg"
                className="min-h-[48px] w-full"
              >
                Checkout
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </Link>
          </div>
        </div>
      </aside>
    </div>
  );
}
