import { useCallback, useEffect, useState } from "react";
import { Eye, Search } from "lucide-react";
import { toast } from "sonner";
import {
  getAllOrders,
  updateOrderStatus,
} from "../../services/orderService";
import { formatCurrency } from "../../utils/formatCurrency";
import { formatDate } from "../../utils/formatDate";
import { usePageTitle } from "../../utils/usePageTitle";
import DataTable from "../../components/admin/DataTable";
import Modal from "../../components/common/Modal";
import { TableSkeleton } from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";

const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
];

const UPDATE_STATUSES = [
  "confirmed",
  "processing",
  "shipped",
  "delivered",
];

function canCancelOrder(order) {
  return (
    ["pending", "confirmed"].includes(order.orderStatus) &&
    order.paymentStatus !== "paid"
  );
}

export default function AdminOrders() {
  usePageTitle("Admin Orders");

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [updatingOrderId, setUpdatingOrderId] = useState(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const list = await getAllOrders({
        search,
        status: statusFilter,
        paymentStatus: paymentFilter,
        dateFrom,
        dateTo,
      });

      setOrders(list || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Could not load orders."
      );
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, paymentFilter, dateFrom, dateTo]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadOrders();
    }, 300);

    return () => clearTimeout(timer);
  }, [loadOrders]);

  const handleStatusChange = async (orderId, nextStatus) => {
    const currentOrder = orders.find(
      (order) => order._id === orderId
    );

    if (!currentOrder || updatingOrderId) return;

    if (
      nextStatus === "cancelled" &&
      !canCancelOrder(currentOrder)
    ) {
      toast.error(
        "This order is not eligible for cancellation."
      );
      return;
    }

    if (currentOrder.orderStatus === "cancelled") {
      toast.error("A cancelled order cannot be updated.");
      return;
    }

    setUpdatingOrderId(orderId);

    try {
      const updated = await updateOrderStatus(
        orderId,
        nextStatus
      );

      // The backend update response may contain an unpopulated
      // user ObjectId. Preserve customer details from the list.
      const mergedOrder = {
        ...currentOrder,
        ...updated,
        customerName:
          updated.customerName || currentOrder.customerName,
        customerEmail:
          updated.customerEmail || currentOrder.customerEmail,
        customerId:
          updated.customerId || currentOrder.customerId,
      };

      setOrders((previous) =>
        previous.map((order) =>
          order._id === orderId ? mergedOrder : order
        )
      );

      setSelectedOrder((previous) =>
        previous?._id === orderId ? mergedOrder : previous
      );

      toast.success(
        `Order status updated to ${nextStatus.toUpperCase()}`
      );
    } catch (err) {
      toast.error(
        err.response?.data?.message ||
          err.message ||
          "Could not update order status."
      );
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const columns = [
    {
      key: "orderNumber",
      header: "Order #",
      render: (row) => (
        <div>
          <p className="font-semibold text-ink">
            {row.orderNumber}
          </p>
          <p className="text-xs text-muted">
            {formatDate(row.createdAt)}
          </p>
        </div>
      ),
    },
    {
      key: "customerName",
      header: "Customer",
      render: (row) => (
        <div>
          <p className="font-medium text-ink">
            {row.customerName || "Customer"}
          </p>
          <p className="text-xs text-muted">
            {row.customerEmail || "No email available"}
          </p>
        </div>
      ),
    },
    {
      key: "paymentStatus",
      header: "Payment",
      render: (row) => (
        <span
          className={`inline-block rounded-[6px] px-2.5 py-1 text-xs font-semibold capitalize ${
            row.paymentStatus === "paid"
              ? "bg-success/15 text-success"
              : row.paymentStatus === "refunded"
              ? "bg-sale/10 text-sale"
              : "bg-bone text-ink"
          }`}
        >
          {row.paymentMethod} · {row.paymentStatus}
        </span>
      ),
    },
    {
      key: "orderStatus",
      header: "Order Status",
      render: (row) => {
        const isUpdating = updatingOrderId === row._id;
        const isCancelled = row.orderStatus === "cancelled";
        const canCancel = canCancelOrder(row);

        const availableStatuses = [
          ...(ORDER_STATUSES.includes(row.orderStatus)
            ? [row.orderStatus]
            : []),
          ...UPDATE_STATUSES.filter(
            (status) => status !== row.orderStatus
          ),
          ...(canCancel ? ["cancelled"] : []),
        ];

        return (
          <select
            value={row.orderStatus}
            disabled={isUpdating || isCancelled}
            onChange={(event) =>
              handleStatusChange(row._id, event.target.value)
            }
            aria-label={`Status for ${row.orderNumber}`}
            className="h-9 rounded-[8px] border border-bone bg-surface px-2.5 text-xs font-medium capitalize text-ink focus:border-primary focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
          >
            {availableStatuses.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        );
      },
    },
    {
      key: "totalAmount",
      header: "Amount",
      render: (row) => (
        <span className="font-semibold text-ink">
          {formatCurrency(row.totalAmount)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Details",
      render: (row) => (
        <button
          type="button"
          onClick={() => setSelectedOrder(row)}
          aria-label={`Inspect order ${row.orderNumber}`}
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-[8px] border border-bone text-ink hover:bg-bg"
        >
          <Eye className="h-4 w-4" />
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
          Fulfilment
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-ink">
          Orders ({orders.length})
        </h1>
      </div>

      {/* Filters */}
      <div className="grid gap-3 rounded-[12px] border border-bone bg-surface p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Order #, customer..."
            aria-label="Search orders"
            className="h-11 w-full rounded-[8px] border border-bone bg-bg pl-9 pr-3 text-sm text-ink focus:border-primary focus:bg-surface focus:outline-none"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          aria-label="Filter by order status"
          className="h-11 rounded-[8px] border border-bone bg-bg px-3 text-sm text-ink focus:border-primary focus:outline-none"
        >
          <option value="all">All order statuses</option>
          {ORDER_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>

        <select
          value={paymentFilter}
          onChange={(event) => setPaymentFilter(event.target.value)}
          aria-label="Filter by payment status"
          className="h-11 rounded-[8px] border border-bone bg-bg px-3 text-sm text-ink focus:border-primary focus:outline-none"
        >
          <option value="all">All payment statuses</option>
          <option value="paid">Paid</option>
          <option value="pending">Pending</option>
          <option value="failed">Failed</option>
          <option value="refunded">Refunded</option>
        </select>

        <input
          type="date"
          value={dateFrom}
          onChange={(event) => setDateFrom(event.target.value)}
          aria-label="Filter from date"
          className="h-11 rounded-[8px] border border-bone bg-bg px-3 text-sm text-ink focus:border-primary focus:outline-none"
        />

        <input
          type="date"
          value={dateTo}
          min={dateFrom || undefined}
          onChange={(event) => setDateTo(event.target.value)}
          aria-label="Filter to date"
          className="h-11 rounded-[8px] border border-bone bg-bg px-3 text-sm text-ink focus:border-primary focus:outline-none"
        />
      </div>

      {error ? (
        <ErrorState message={error} onRetry={loadOrders} />
      ) : loading ? (
        <TableSkeleton rows={6} cols={6} />
      ) : (
        <DataTable
          columns={columns}
          data={orders}
          emptyMessage="No orders match your filters."
        />
      )}

      {/* Order details modal */}
      <Modal
        isOpen={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        title={
          selectedOrder
            ? `Order ${selectedOrder.orderNumber}`
            : "Order"
        }
        maxWidthClass="max-w-xl"
      >
        {selectedOrder && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap justify-between gap-2 rounded-[8px] border border-bone bg-bg p-3.5">
              <div>
                <p className="font-semibold text-ink">
                  {selectedOrder.customerName}
                </p>
                <p className="text-xs text-muted">
                  {selectedOrder.customerEmail}
                </p>
              </div>

              <div className="text-right">
                <p className="font-bold text-ink">
                  {formatCurrency(selectedOrder.totalAmount)}
                </p>
                <p className="text-xs capitalize text-muted">
                  {selectedOrder.paymentMethod} ·{" "}
                  {selectedOrder.paymentStatus}
                </p>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Items
              </p>

              <ul className="mt-2 divide-y divide-bone rounded-[8px] border border-bone">
                {selectedOrder.items?.map((item, index) => (
                  <li
                    key={`${item.productId || item.name}-${index}`}
                    className="flex justify-between gap-3 px-3.5 py-2.5"
                  >
                    <span>
                      {item.name} × {item.quantity}
                    </span>
                    <span className="font-semibold">
                      {formatCurrency(
                        item.lineTotal ??
                          item.price * item.quantity
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {selectedOrder.shippingAddress && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Shipping Address
                </p>
                <p className="mt-1 text-muted">
                  {selectedOrder.shippingAddress.fullName}
                  <br />
                  {selectedOrder.shippingAddress.line1}
                  {selectedOrder.shippingAddress.line2
                    ? `, ${selectedOrder.shippingAddress.line2}`
                    : ""}
                  <br />
                  {selectedOrder.shippingAddress.city},{" "}
                  {selectedOrder.shippingAddress.state} —{" "}
                  {selectedOrder.shippingAddress.pincode}
                  <br />
                  {selectedOrder.shippingAddress.phone}
                </p>
              </div>
            )}

            <div className="flex justify-between border-t border-bone pt-3">
              <span className="text-muted">Subtotal</span>
              <span>{formatCurrency(selectedOrder.subtotal)}</span>
            </div>

            <div className="flex justify-between">
              <span className="text-muted">Shipping</span>
              <span>
                {formatCurrency(selectedOrder.deliveryCharge)}
              </span>
            </div>

            <div className="flex justify-between font-semibold text-ink">
              <span>Total</span>
              <span>
                {formatCurrency(selectedOrder.totalAmount)}
              </span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
