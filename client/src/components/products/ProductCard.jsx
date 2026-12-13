import { Link } from "react-router-dom";
import { Heart, ShoppingBag } from "lucide-react";
import ProductImage from "../common/ProductImage";
import ProductRating from "./ProductRating";
import { formatCurrency } from "../../utils/formatCurrency";
import { useCart } from "../../hooks/useCart";
import { useWishlist } from "../../hooks/useWishlist";

export default function ProductCard({ product }) {
  const { addItem } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();

  const saved = isWishlisted(product._id);
  const inStock = (product.stockQuantity ?? 0) > 0;

  return (
    <article className="group flex flex-col overflow-hidden rounded-[12px] border border-bone bg-surface transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-md">
      <div className="relative">
        <Link
          to={`/products/${product._id}`}
          className="block overflow-hidden border-b border-bone/70"
        >
          <ProductImage
            src={product.images?.[0]}
            alt={product.name}
            brand={product.brand}
            category={product.category}
            aspectClass="aspect-square"
            paddingClass="p-6"
            imgClassName="object-contain transition-transform duration-200 group-hover:scale-[1.03]"
          />
        </Link>

        {product.discount > 0 && (
          <span className="absolute left-3 top-3 rounded-[6px] bg-sale px-2 py-1 text-[11px] font-semibold tracking-wide text-surface">
            {product.discount}% OFF
          </span>
        )}

        <button
          type="button"
          onClick={() => toggleWishlist(product)}
          aria-label={saved ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          className="absolute right-2.5 top-2.5 flex h-10 w-10 items-center justify-center rounded-full border border-bone bg-surface/90 text-ink transition-colors hover:bg-surface cursor-pointer"
        >
          <Heart
            className={`h-4 w-4 ${saved ? "fill-sale text-sale" : "text-muted"}`}
          />
        </button>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-medium uppercase tracking-wider text-muted">
            {product.brand}
          </span>
          <span
            className={`font-medium ${
              inStock ? "text-success" : "text-sale"
            }`}
          >
            {inStock ? "In stock" : "Out of stock"}
          </span>
        </div>

        <Link
          to={`/products/${product._id}`}
          className="mt-1.5 line-clamp-2 text-sm font-semibold leading-snug text-ink transition-colors hover:text-primary"
        >
          {product.name}
        </Link>

        <div className="mt-2">
          <ProductRating rating={product.rating} reviewCount={product.reviewCount} />
        </div>

        <div className="mt-auto pt-4">
          <div className="flex items-baseline gap-2">
            <span className="text-base font-semibold tracking-tight text-ink tabular-nums">
              {formatCurrency(product.price)}
            </span>
            {product.originalPrice > product.price && (
              <span className="text-xs text-muted line-through tabular-nums">
                {formatCurrency(product.originalPrice)}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={!inStock}
            onClick={() => addItem(product, 1)}
            className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[8px] bg-primary px-4 py-2 text-xs font-semibold uppercase tracking-[0.06em] text-surface transition-colors duration-200 hover:bg-primary-hover disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
          >
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            {inStock ? "Add to cart" : "Unavailable"}
          </button>
        </div>
      </div>
    </article>
  );
}
