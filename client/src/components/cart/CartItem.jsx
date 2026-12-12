import { Link } from "react-router-dom";
import { Minus, Plus, Trash2 } from "lucide-react";
import ProductImage from "../common/ProductImage";
import { formatCurrency } from "../../utils/formatCurrency";

export default function CartItem({ item, onUpdateQuantity, onRemove }) {
  const maxQty = item.stockQuantity ?? 10;

  return (
    <div className="flex flex-col gap-4 rounded-[12px] border border-bone bg-surface p-4 sm:flex-row sm:items-center">
      <Link to={`/products/${item._id}`} className="w-full shrink-0 sm:w-28">
        <ProductImage
          src={item.image}
          alt={item.name}
          aspectClass="aspect-square"
          paddingClass="p-2"
          size="sm"
          className="rounded-[8px]"
        />
      </Link>

      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium uppercase tracking-wider text-muted">
          {item.brand} · {item.category}
        </p>
        <Link
          to={`/products/${item._id}`}
          className="mt-0.5 block text-sm font-semibold text-ink hover:text-primary"
        >
          {item.name}
        </Link>
        <div className="mt-1.5 flex items-baseline gap-2">
          <span className="text-sm font-bold text-ink">
            {formatCurrency(item.price)}
          </span>
          {item.originalPrice > item.price && (
            <span className="text-xs text-muted line-through">
              {formatCurrency(item.originalPrice)}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 sm:justify-end">
        <div className="flex h-11 items-center rounded-[8px] border border-bone bg-bg">
          <button
            type="button"
            onClick={() => onUpdateQuantity(item._id, item.quantity - 1)}
            aria-label={`Decrease quantity for ${item.name}`}
            className="flex h-11 w-10 items-center justify-center text-ink hover:bg-bone/40 cursor-pointer"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <span className="w-8 text-center text-sm font-semibold text-ink">
            {item.quantity}
          </span>
          <button
            type="button"
            disabled={item.quantity >= maxQty}
            onClick={() => onUpdateQuantity(item._id, item.quantity + 1)}
            aria-label={`Increase quantity for ${item.name}`}
            className="flex h-11 w-10 items-center justify-center text-ink hover:bg-bone/40 disabled:opacity-40 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="text-right">
          <p className="text-sm font-bold text-ink">
            {formatCurrency(item.price * item.quantity)}
          </p>
          <button
            type="button"
            onClick={() => onRemove(item._id)}
            aria-label={`Remove ${item.name} from cart`}
            className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-sale hover:underline cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Remove
          </button>
        </div>
      </div>
    </div>
  );
}
