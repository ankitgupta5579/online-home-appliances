import { Link, useLocation } from "react-router-dom";
import { CheckCircle2, Package, ArrowRight } from "lucide-react";
import { brand } from "../config/brand";
import { formatCurrency } from "../utils/formatCurrency";
import { formatDate } from "../utils/formatDate";
import { usePageTitle } from "../utils/usePageTitle";
import Button from "../components/common/Button";

export default function OrderSuccess() {
  usePageTitle("Order Confirmed");
  const location = useLocation();
  const order = location.state?.order;

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:py-16">
      <div className="rounded-[12px] border border-bone bg-surface p-6 sm:p-10">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-success/15 text-success">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <p className="mt-5 text-xs font-semibold uppercase tracking-[0.14em] text-success">
            Order Confirmed
          </p>
          <h1 className="mt-2 font-serif text-3xl font-semibold text-ink">
            Thank you for shopping with {brand.name}
          </h1>
          <p className="mt-2 max-w-md text-sm text-muted">
            We have received your order and will schedule white-glove delivery and brand-authorised installation shortly.
          </p>
        </div>

        {order && (
          <div className="mt-8 space-y-5 border-t border-bone pt-6">
            <div className="grid gap-4 rounded-[8px] border border-bone bg-bg p-4 text-sm sm:grid-cols-3">
              <div>
                <p className="text-xs text-muted">Order Number</p>
                <p className="mt-0.5 font-semibold text-ink">{order.orderNumber}</p>
              </div>
              <div>
                <p className="text-xs text-muted">Date</p>
                <p className="mt-0.5 font-semibold text-ink">
                  {formatDate(order.createdAt)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted">Amount Paid</p>
                <p className="mt-0.5 font-semibold text-ink">
                  {formatCurrency(order.totalAmount)}
                </p>
              </div>
            </div>

            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
                Items Ordered
              </h2>
              <ul className="mt-2 divide-y divide-bone rounded-[8px] border border-bone">
                {order.items?.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-center justify-between gap-4 px-4 py-3 text-sm"
                  >
                    <span className="font-medium text-ink">
                      {item.name}{" "}
                      <span className="whitespace-nowrap text-muted">× {item.quantity}</span>
                    </span>
                    <span className="shrink-0 font-semibold text-ink">
                      {formatCurrency(item.price * item.quantity)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {order.shippingAddress && (
              <div className="text-sm">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Delivery Address
                </p>
                <p className="mt-1 font-medium text-ink">
                  {order.shippingAddress.fullName}
                </p>
                <p className="text-muted">
                  {order.shippingAddress.line1}, {order.shippingAddress.city},{" "}
                  {order.shippingAddress.state} — {order.shippingAddress.pincode}
                </p>
              </div>
            )}
          </div>
        )}

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3 border-t border-bone pt-6">
          {order?._id ? (
            <Link to={`/account/orders/${order._id}`}>
              <Button variant="primary">
                <Package className="h-4 w-4" />
                Track order
              </Button>
            </Link>
          ) : (
            <Link to="/account/orders">
              <Button variant="primary">
                <Package className="h-4 w-4" />
                View my orders
              </Button>
            </Link>
          )}
          <Link to="/products">
            <Button variant="secondary">
              Continue shopping
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
