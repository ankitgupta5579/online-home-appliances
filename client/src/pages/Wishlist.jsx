import { Link } from "react-router-dom";
import { Heart, ShoppingBag, Trash2 } from "lucide-react";
import { useWishlist } from "../hooks/useWishlist";
import { useCart } from "../hooks/useCart";
import { formatCurrency } from "../utils/formatCurrency";
import { usePageTitle } from "../utils/usePageTitle";
import ProductImage from "../components/common/ProductImage";
import EmptyState from "../components/common/EmptyState";
import Button from "../components/common/Button";
import BackToHomeButton from "../components/common/BackToHomeButton";

export default function Wishlist() {
  usePageTitle("Wishlist");
  const { items, removeFromWishlist } = useWishlist();
  const { addItem } = useCart();

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-12">
      <div className="mb-4">
        <BackToHomeButton />
      </div>
      <div className="mb-8 border-b border-border pb-6">
        <p className="text-[14px] font-medium text-accent-text">
          Saved for later
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-ink">
          My Wishlist ({items.length})
        </h1>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="No saved appliances yet"
          description="Tap the heart icon on any appliance to save and compare models before ordering."
          actionLabel="Browse catalogue"
          actionTo="/products"
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((product) => {
            const inStock = (product.stockQuantity ?? 0) > 0;
            return (
              <article
                key={product._id}
                className="flex flex-col overflow-hidden rounded-[16px] border border-border bg-white shadow-[0_6px_24px_rgba(16,32,45,0.06)] transition-all duration-200 hover:border-accent hover:shadow-[0_10px_30px_rgba(16,32,45,0.10)]"
              >
                <Link
                  to={`/products/${product._id}`}
                  className="block overflow-hidden border-b border-border bg-white"
                >
                  <ProductImage
                    src={product.images?.[0]}
                    alt={product.name}
                    fitMode="auto"
                    aspectClass="aspect-[4/5]"
                    width={480}
                    height={600}
                  />
                </Link>
                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-center justify-between text-[14px]">
                    <span className="font-medium text-accent-text">
                      {product.brand}
                    </span>
                    <span className={inStock ? "inline-flex items-center gap-1.5 text-[14px] font-medium text-ink" : "text-[14px] font-medium text-sale"}>
                      {inStock && <span className="h-2 w-2 rounded-full bg-success" aria-hidden="true" />}
                      {inStock ? "In stock" : "Out of stock"}
                    </span>
                  </div>
                  <Link
                    to={`/products/${product._id}`}
                    className="mt-1.5 line-clamp-2 text-[18px] font-medium leading-snug text-ink hover:text-primary"
                  >
                    {product.name}
                  </Link>
                  <p className="mt-2 font-sans text-[26px] font-semibold leading-tight text-ink tabular-nums">
                    {formatCurrency(product.price)}
                  </p>

                  <div className="mt-auto flex gap-2 pt-4">
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={!inStock}
                      className="flex-1"
                      onClick={() => addItem(product, 1)}
                    >
                      <ShoppingBag className="h-3.5 w-3.5" />
                      Move to cart
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      aria-label={`Remove ${product.name} from wishlist`}
                      onClick={() => removeFromWishlist(product._id)}
                    >
                      <Trash2 className="h-4 w-4 text-sale" />
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
