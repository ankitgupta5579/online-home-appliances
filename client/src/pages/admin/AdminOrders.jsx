import { useCallback, useEffect, useState } from "react";
import { Eye, Search } from "lucide-react";
import { toast } from "sonner";
import { getAllOrders, updateOrderStatus } from "../../services/orderService";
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

export default function AdminOrders() {
  usePageTitle("Admin Orders");
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [selectedOrder, setSelectedOrder] = useState(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await getAllOrders({
        search,
        status: statusFilter,
        paymentStatus: paymentFilter,
        dateFrom,
      });
      setOrders(list || []);
    } catch (err) {
      setError(err.message || "Could not load orders.");
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, paymentFilter, dateFrom]);

  useEffect(() => {
    const t = setTimeout(loadOrders, 200);
    return () => clearTimeout(t);
  }, [loadOrders]);

  const handleStatusChange = async (orderId, nextStatus) => {
    try {
      const updated = await updateOrderStatus(orderId, nextStatus);
      setOrders((prev) => prev.map((o) => (o._id === orderId ? updated : o)));
      if (selectedOrder?._id === orderId) setSelectedOrder(updated);
      toast.success(`Order status updated to ${nextStatus}`);
    } catch (err) {
      toast.error(err.message || "Could not update status.");
    }
  };

  const columns = [
    {
      key: "orderNumber",
      header: "Order #",
      render: (row) => (
        <div>
          <p className="font-semibold text-ink">{row.orderNumber}</p>
          <p className="text-xs text-muted">{formatDate(row.createdAt)}</p>
        </div>
      ),
    },
    {
      key: "customerName",
      header: "Customer",
      render: (row) => (
        <div>
          <p className="font-medium text-ink">{row.customerName}</p>
          <p className="text-xs text-muted">{row.customerEmail}</p>
        </div>
      ),
    },
    {
      key: "paymentStatus",
      header: "Payment",
      render: (row) => (
        <span
          className={`rounded-[6px] px-2.5 py-1 text-xs font-semibold capitalize ${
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
      render: (row) => (
        <select
          value={row.orderStatus}
          onChange={(e) => handleStatusChange(row._id, e.target.value)}
          aria-label={`Status for ${row.orderNumber}`}
          className="h-9 rounded-[8px] border border-bone bg-surface px-2.5 text-xs font-medium capitalize text-ink focus:border-primary focus:outline-none"
        >
          {ORDER_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      ),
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
          className="flex h-9 w-9 items-center justify-center rounded-[8px] border border-bone text-ink hover:bg-bg cursor-pointer"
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
      <div className="grid gap-3 rounded-[12px] border border-bone bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Order #, customer name..."
            aria-label="Search orders"
            className="h-11 w-full rounded-[8px] border border-bone bg-bg pl-9 pr-3 text-sm text-ink focus:border-primary focus:bg-surface focus:outline-none"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by order status"
          className="h-11 rounded-[8px] border border-bone bg-bg px-3 text-sm text-ink focus:border-primary focus:outline-none"
        >
          <option value="all">All order statuses</option>
          {ORDER_STATUSES.map((st) => (
            <option key={st} value={st} className="capitalize">
              {st}
            </option>
          ))}
        </select>

        <select
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value)}
          aria-label="Filter by payment status"
          className="h-11 rounded-[8px] border border-bone bg-bg px-3 text-sm text-ink focus:border-primary focus:outline-none"
        >
          <option value="all">All payment statuses</option>
          <option value="paid">Paid</option>
          <option value="pending">Pending</option>
          <option value="refunded">Refunded</option>
        </select>

        <input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          aria-label="Filter from date"
          className="h-11 rounded-[8px] border border-bone bg-bg px-3 text-sm text-ink focus:border-primary focus:outline-none"
        />
      </div>

      {error ? (
        <ErrorState message={error} onRetry={loadOrders} />
      ) : loading ? (
        <TableSkeleton rows={6} cols={6} />
      ) : (
        <DataTable columns={columns} data={orders} />
      )}

      <Modal
        isOpen={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        title={selectedOrder ? `Order ${selectedOrder.orderNumber}` : "Order"}
        maxWidthClass="max-w-xl"
      >
        {selectedOrder && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap justify-between gap-2 rounded-[8px] border border-bone bg-bg p-3.5">
              <div>
                <p className="font-semibold text-ink">{selectedOrder.customerName}</p>
                <p className="text-xs text-muted">{selectedOrder.customerEmail}</p>
              </div>
              <div className="text-right">
                <p className="font-bold text-ink">
                  {formatCurrency(selectedOrder.totalAmount)}
                </p>
                <p className="text-xs capitalize text-muted">
                  {selectedOrder.paymentMethod} · {selectedOrder.paymentStatus}
                </p>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Items
              </p>
              <ul className="mt-2 divide-y divide-bone rounded-[8px] border border-bone">
                {selectedOrder.items?.map((item, idx) => (
                  <li key={idx} className="flex justify-between gap-3 px-3.5 py-2.5">
                    <span>
                      {item.name} × {item.quantity}
                    </span>
                    <span className="font-semibold">
                      {formatCurrency(item.price * item.quantity)}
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
                  {selectedOrder.shippingAddress.line1},{" "}
                  {selectedOrder.shippingAddress.city},{" "}
                  {selectedOrder.shippingAddress.state} —{" "}
                  {selectedOrder.shippingAddress.pincode}
                </p>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
