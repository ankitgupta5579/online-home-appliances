import { useState } from "react";
import { useLocation } from "react-router-dom";
import {
  CheckCircle2,
  Download,
  Loader2,
  Package,
  ArrowRight
} from "lucide-react";
import { toast } from "sonner";

import { brand } from "../config/brand";
import { downloadOrderInvoice } from "../services/orderService";
import { formatCurrency } from "../utils/formatCurrency";
import { formatDate } from "../utils/formatDate";
import { usePageTitle } from "../utils/usePageTitle";

import Button from "../components/common/Button";
import BackToHomeButton from "../components/common/BackToHomeButton";

export default function OrderSuccess() {
  usePageTitle("Order Confirmed");

  const location = useLocation();
  const order = location.state?.order;
  const [downloadingInvoice, setDownloadingInvoice] = useState(false);

  const handleDownloadInvoice = async () => {
    if (!order?._id || downloadingInvoice) return;
    setDownloadingInvoice(true);
    try {
      await downloadOrderInvoice(order._id, order.orderNumber);
      toast.success("Invoice downloaded");
    } catch (err) {
      toast.error(
        err.response?.data?.message ||
          err.message ||
          "Could not download invoice."
      );
    } finally {
      setDownloadingInvoice(false);
    }
  };

  const isCOD = String(order?.paymentMethod || "").toUpperCase() === "COD";
  const isPaid = String(order?.paymentStatus || "").toUpperCase() === "PAID";
  const isCancelled =
    String(order?.orderStatus || "").toUpperCase() === "CANCELLED";

  const address = order?.shippingAddress;

  const addressLine =
    address?.addressLine || address?.line1 || "";

  const postalCode =
    address?.postalCode || address?.pincode || "";

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:py-16">

      <div className="rounded-[16px] border border-border bg-white p-6 shadow-[0_6px_24px_rgba(16,32,45,0.06)] sm:p-10">

        {/* SUCCESS HEADER */}
        <div className="flex flex-col items-center text-center">

          <div className="flex h-14 w-14 items-center justify-center rounded-full border border-accent bg-surface-alt text-primary">
            <CheckCircle2 className="h-7 w-7 text-accent-text" />
          </div>

          <p className="mt-5 text-[14px] font-medium text-accent-text">
            {isCancelled
              ? "Order Cancelled"
              : "Order Confirmed"}
          </p>

          <h1 className="mt-2 font-serif text-3xl font-semibold text-ink">
            {isCancelled
              ? "Your order was cancelled"
              : `Thank you for shopping with ${brand.name}`}
          </h1>

          <p className="mt-2 max-w-md text-[15px] text-muted">
            {isCancelled
              ? "Your order has been cancelled. Please contact support if you need assistance."
              : isCOD
                ? "Your order has been received. A PDF invoice has been sent to your registered email. Please pay when your appliance is delivered."
                : isPaid
                  ? "Your payment has been verified successfully and your PDF invoice has been sent to your email. We will schedule delivery and installation shortly."
                  : "Your order has been received. Payment confirmation is pending."}
          </p>

        </div>


        {/* ORDER DETAILS */}
        {order && (
          <div className="mt-8 space-y-5 border-t border-border pt-6">

            <div className="grid gap-4 rounded-[10px] border border-border bg-surface-alt p-4 text-[15px] sm:grid-cols-3">

              <div>
                <p className="text-[14px] text-muted">
                  Order Number
                </p>

                <p className="mt-0.5 font-semibold text-ink">
                  {order.orderNumber}
                </p>
              </div>

              <div>
                <p className="text-[14px] text-muted">
                  Date
                </p>

                <p className="mt-0.5 font-semibold text-ink">
                  {formatDate(order.createdAt)}
                </p>
              </div>

              <div>
                <p className="text-[14px] text-muted">
                  {isPaid ? "Amount Paid" : "Order Total"}
                </p>

                <p className="mt-0.5 font-semibold text-ink tabular-nums">
                  {formatCurrency(order.totalAmount)}
                </p>
              </div>

            </div>


            {/* PAYMENT STATUS */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-border p-4 text-[15px]">

              <span className="text-muted">
                Payment status
              </span>

              <span className={`font-semibold ${
                isPaid
                  ? "text-primary"
                  : "text-ink"
              }`}>
                {order.paymentStatus || "PENDING"}
              </span>

            </div>


            {/* ITEMS ORDERED */}
            <div>
              <h2 className="font-serif text-[24px] font-semibold text-ink">
                Items Ordered
              </h2>

              <ul className="mt-2 divide-y divide-border rounded-[10px] border border-border">

                {order.items?.map((item, index) => (
                  <li
                    key={item._id || item.product || index}
                    className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]"
                  >

                    <span className="font-medium text-ink">
                      {item.name}{" "}
                      <span className="whitespace-nowrap text-muted">
                        × {item.quantity}
                      </span>
                    </span>

                    <span className="shrink-0 font-semibold text-ink tabular-nums">
                      {formatCurrency(
                        item.lineTotal ??
                        item.price * item.quantity
                      )}
                    </span>

                  </li>
                ))}

              </ul>
            </div>


            {/* DELIVERY ADDRESS */}
            {address && (
              <div className="text-[15px]">

                <p className="text-[14px] font-semibold text-muted">
                  Delivery Address
                </p>

                <p className="mt-1 font-medium text-ink">
                  {address.fullName}
                </p>

                <p className="text-muted">
                  {addressLine}
                  {address.landmark
                    ? `, ${address.landmark}`
                    : ""}
                  , {address.city}, {address.state}
                  {" — "}
                  {postalCode}
                </p>

                {address.phone && (
                  <p className="mt-1 text-muted">
                    Phone: {address.phone}
                  </p>
                )}

              </div>
            )}

          </div>
        )}


        {/* ACTION BUTTONS */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3 border-t border-border pt-6">

          {order?._id ? (
            <>
              <Button to={`/account/orders/${order._id}`} variant="primary">
                <Package className="h-4 w-4" />
                Track order
              </Button>
              <Button
                variant="secondary"
                disabled={downloadingInvoice}
                onClick={handleDownloadInvoice}
              >
                {downloadingInvoice ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="h-4 w-4" aria-hidden="true" />
                )}
                {downloadingInvoice ? "Preparing PDF..." : "Download Invoice"}
              </Button>
            </>
          ) : (
            <Button to="/account/orders" variant="primary">
              <Package className="h-4 w-4" />
              View my orders
            </Button>
          )}

          <Button to="/products" variant="secondary">
            Continue shopping
            <ArrowRight className="h-4 w-4" />
          </Button>

          <BackToHomeButton className="py-2.5 px-4 text-[14px]" />

        </div>

      </div>
    </div>
  );
}
