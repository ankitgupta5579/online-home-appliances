import { Link } from "react-router-dom";
import { Minus, Plus, Trash2 } from "lucide-react";
import ProductImage from "../common/ProductImage";
import { formatCurrency } from "../../utils/formatCurrency";

export default function CartItem({ item, onUpdateQuantity, onRemove }) {
  const maxQty = item.stockQuantity ?? 10;

  return (
    <div className="flex flex-col gap-4 rounded-[16px] border border-border bg-white p-4 shadow-[0_6px_24px_rgba(16,32,45,0.06)] sm:flex-row sm:items-center">
      <Link to={`/products/${item._id}`} className="w-24 shrink-0 sm:w-28">
        <ProductImage
          src={item.image}
          alt={item.name}
          aspectClass="aspect-[4/5]"
          bgClass="bg-white"
          fitMode="auto"
          width={112}
          height={140}
          size="sm"
          className="rounded-[10px] border border-border"
        />
      </Link>

      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-medium text-accent-text">
          {item.brand}{item.category ? ` · ${item.category}` : ""}
        </p>
        <Link
          to={`/products/${item._id}`}
          className="mt-1 block text-[18px] font-medium leading-snug text-ink hover:text-primary"
        >
          {item.name}
        </Link>
        <div className="mt-1.5 flex items-baseline gap-2.5">
          <span className="font-sans text-[18px] font-semibold text-ink tabular-nums">
            {formatCurrency(item.price)}
          </span>
          {item.originalPrice > item.price && (
            <span className="text-[15px] text-muted line-through tabular-nums">
              {formatCurrency(item.originalPrice)}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 sm:justify-end">
        <div className="flex h-11 items-center rounded-[10px] border border-border bg-white">
          <button
            type="button"
            onClick={() => onUpdateQuantity(item._id, item.quantity - 1)}
            aria-label={`Decrease quantity for ${item.name}`}
            className="flex h-11 w-11 min-w-[44px] items-center justify-center text-ink hover:bg-surface-alt cursor-pointer"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <span className="w-8 text-center text-[15px] font-semibold text-ink tabular-nums">
            {item.quantity}
          </span>
          <button
            type="button"
            disabled={item.quantity >= maxQty}
            onClick={() => onUpdateQuantity(item._id, item.quantity + 1)}
            aria-label={`Increase quantity for ${item.name}`}
            className="flex h-11 w-11 min-w-[44px] items-center justify-center text-ink hover:bg-surface-alt disabled:opacity-40 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="text-right">
          <p className="font-sans text-[18px] font-semibold text-ink tabular-nums">
            {formatCurrency(item.price * item.quantity)}
          </p>
          <button
            type="button"
            onClick={() => onRemove(item._id)}
            aria-label={`Remove ${item.name} from cart`}
            className="mt-1 inline-flex min-h-[44px] items-center gap-1.5 px-2 text-[14px] font-medium text-sale hover:underline cursor-pointer"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Remove
          </button>
        </div>
      </div>
    </div>
  );
}
