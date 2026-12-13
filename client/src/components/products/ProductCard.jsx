import { Link } from "react-router-dom";
import { Heart, ShoppingBag } from "lucide-react";
import ProductImage from "../common/ProductImage";
import ProductRating from "./ProductRating";
import { formatCurrency } from "../../utils/formatCurrency";
import { SHOW_EMI } from "../../config/storefront";
import { useCart } from "../../hooks/useCart";
import { useWishlist } from "../../hooks/useWishlist";

export default function ProductCard({ product }) {
  const { addItem } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();

  const saved = isWishlisted(product._id);
  const stockCount = Number(product.stockQuantity ?? 0);
  const inStock = stockCount > 0;
  const lowStock = inStock && stockCount <= 5;
  const savings =
    product.originalPrice > product.price
      ? product.originalPrice - product.price
      : 0;
  const estimatedEmi = SHOW_EMI
    ? Math.max(1, Math.round(product.price / 12))
    : 0;

  return (
    <article className="group flex flex-col overflow-hidden rounded-[16px] border border-border bg-white shadow-[0_6px_24px_rgba(16,32,45,0.06)] transition-all duration-200 hover:-translate-y-0.5 hover:border-accent hover:shadow-[0_12px_32px_rgba(16,32,45,0.10)]">
      <div className="relative">
        <Link
          to={`/products/${product._id}`}
          className="block overflow-hidden border-b border-border"
        >
          <ProductImage
            src={product.images?.[0]}
            alt={product.name}
            aspectClass="aspect-[4/5]"
            bgClass="bg-white"
            fitMode="auto"
            width={480}
            height={600}
          />
        </Link>

        {product.discount > 0 && (
          <span className="absolute left-3 top-3 rounded-[6px] bg-accent px-2.5 py-1 text-[13px] font-semibold text-primary">
            {product.discount}% off
          </span>
        )}

        <button
          type="button"
          onClick={() => toggleWishlist(product)}
          aria-label={
            saved
              ? `Remove ${product.name} from wishlist`
              : `Save ${product.name} to wishlist`
          }
          className="absolute right-2.5 top-2.5 flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-border bg-white text-ink transition-colors duration-200 hover:border-accent hover:bg-surface-alt cursor-pointer"
        >
          <Heart
            className={`h-5 w-5 ${
              saved ? "fill-accent text-accent" : "text-muted"
            }`}
            aria-hidden="true"
          />
        </button>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[14px] font-medium text-accent-text">
            {product.brand}
          </span>
          {!inStock ? (
            <span className="text-[14px] font-medium text-muted">
              Out of stock
            </span>
          ) : lowStock ? (
            <span className="text-[14px] font-medium text-accent-text">
              Only {stockCount} left
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-[14px] font-medium text-ink">
              <span
                className="h-2 w-2 rounded-full bg-success"
                aria-hidden="true"
              />
              In stock
            </span>
          )}
        </div>

        <Link
          to={`/products/${product._id}`}
          className="mt-2 line-clamp-2 text-[18px] font-medium leading-snug text-ink transition-colors duration-200 hover:text-primary"
        >
          {product.name}
        </Link>

        <div className="mt-2.5">
          <ProductRating
            rating={product.rating}
            reviewCount={product.reviewCount}
          />
        </div>

        <div className="mt-auto pt-4">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <span className="font-sans text-[26px] font-semibold leading-tight tracking-tight text-ink tabular-nums">
              {formatCurrency(product.price)}
            </span>
            {product.originalPrice > product.price && (
              <span className="text-[15px] text-muted line-through tabular-nums">
                {formatCurrency(product.originalPrice)}
              </span>
            )}
          </div>

          {savings > 0 && (
            <p className="mt-1 text-[15px] font-medium text-success tabular-nums">
              You save {formatCurrency(savings)}
            </p>
          )}

          {SHOW_EMI && (
            <p className="mt-1 text-[14px] text-muted tabular-nums">
              EMI from {formatCurrency(estimatedEmi)}/mo
            </p>
          )}

          <button
            type="button"
            disabled={!inStock}
            onClick={() => addItem(product, 1)}
            className="mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[10px] border border-transparent bg-primary px-4 py-3 text-[15px] font-medium text-white transition-all duration-200 hover:-translate-y-px hover:border-accent hover:bg-primary-deep focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
          >
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            {inStock ? "Add to cart" : "Unavailable"}
          </button>
        </div>
      </div>
    </article>
  );
}
