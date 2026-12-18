
import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, Download, Eye, Loader2, Search } from "lucide-react";
import { toast } from "sonner";

import {
  getAllOrders,
  getAdminOrderById,
  updateOrderStatus,
  markCodOrderAsPaid,
  downloadOrderInvoice,
} from "../../services/orderService";

import { formatCurrency } from "../../utils/formatCurrency";
import { formatDate } from "../../utils/formatDate";
import { formatOrderStatus } from "../../utils/orderStatus";
import { usePageTitle } from "../../utils/usePageTitle";

import DataTable from "../../components/admin/DataTable";
import Modal from "../../components/common/Modal";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import Pagination from "../../components/common/Pagination";
import { TableSkeleton } from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";

const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "out_for_delivery",
  "delivered",
  "cancelled",
];

function getOrderStatus(order) {
  return String(order?.orderStatus || "").toLowerCase();
}

function getPaymentStatus(order) {
  return String(order?.paymentStatus || "").toUpperCase();
}

function getPaymentMethod(order) {
  return String(order?.paymentMethod || "").toUpperCase();
}

function canCancelOrder(order) {
  return (
    ["pending", "confirmed"].includes(getOrderStatus(order)) &&
    getPaymentStatus(order) !== "PAID"
  );
}

// Only show valid next order statuses.
function getAvailableStatuses(order) {
  const currentStatus = getOrderStatus(order);
  const paymentMethod = getPaymentMethod(order);
  const paymentStatus = getPaymentStatus(order);

  const transitions = {
    pending: ["confirmed"],
    confirmed: ["processing"],
    processing: ["shipped"],
    shipped: ["out_for_delivery"],
    out_for_delivery: ["delivered"],
    delivered: [],
    cancelled: [],
  };

  let nextStatuses = transitions[currentStatus] || [];

  // Razorpay orders must be paid before fulfilment.
  if (
    paymentMethod === "RAZORPAY" &&
    paymentStatus !== "PAID"
  ) {
    nextStatuses = [];
  }

  return [
    currentStatus,
    ...nextStatuses,
    ...(canCancelOrder(order) ? ["cancelled"] : []),
  ].filter(
    (status, index, array) =>
      status && array.indexOf(status) === index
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
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState(null);
  const [paymentUpdating, setPaymentUpdating] = useState(false);
  const [downloadingInvoice, setDownloadingInvoice] = useState(false);
  const [confirmCodOpen, setConfirmCodOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalOrders, setTotalOrders] = useState(0);
  const PAGE_SIZE = 15;

  // LOAD PAGINATED & FILTERED ORDERS FROM SERVER
  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await getAllOrders({
        page: currentPage,
        limit: PAGE_SIZE,
        search,
        status: statusFilter,
        paymentStatus: paymentFilter,
        dateFrom,
        dateTo,
      });

      setOrders(response?.orders || []);
      setTotalOrders(Number(response?.totalOrders ?? 0));
      setTotalPages(Math.max(1, Number(response?.totalPages ?? 1)));
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Could not load orders."
      );
    } finally {
      setLoading(false);
    }
  }, [
    currentPage,
    search,
    statusFilter,
    paymentFilter,
    dateFrom,
    dateTo,
  ]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadOrders();
    }, 300);

    return () => clearTimeout(timer);
  }, [loadOrders]);

  const detailsRequestIdRef = useRef(0);

  // FETCH COMPLETE ORDER DETAILS
  const handleViewOrder = async (orderId) => {
    const requestId = ++detailsRequestIdRef.current;
    setDetailsLoading(true);
    setSelectedOrder(null);

    try {
      const order = await getAdminOrderById(orderId);

      if (detailsRequestIdRef.current !== requestId) return;

      if (!order) {
        throw new Error("Order not found.");
      }

      setSelectedOrder(order);
    } catch (err) {
      if (detailsRequestIdRef.current !== requestId) return;
      toast.error(
        err.response?.data?.message ||
          err.message ||
          "Unable to load order details."
      );
    } finally {
      if (detailsRequestIdRef.current === requestId) {
        setDetailsLoading(false);
      }
    }
  };

  // UPDATE ORDER STATUS
  const handleStatusChange = async (orderId, nextStatus) => {
    const currentOrder = orders.find(
      (order) => order._id === orderId
    );

    if (!currentOrder || updatingOrderId) return;

    if (
      !getAvailableStatuses(currentOrder).includes(nextStatus) ||
      nextStatus === getOrderStatus(currentOrder)
    ) {
      toast.error("This order status transition is not allowed.");
      return;
    }

    setUpdatingOrderId(orderId);

    try {
      const updated = await updateOrderStatus(
        orderId,
        nextStatus
      );

      const mergedOrder = {
        ...currentOrder,
        ...updated,
        customerName:
          updated.customerName && updated.customerName !== "Customer"
            ? updated.customerName
            : currentOrder.customerName,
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
        previous?._id === orderId
          ? { ...previous, ...mergedOrder }
          : previous
      );

      toast.success(
        `Order status updated to ${formatOrderStatus(nextStatus)}`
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

  // MARK COD PAYMENT AS PAID
  const handleMarkCodAsPaid = async () => {
    if (!selectedOrder || paymentUpdating) return;

    if (getPaymentMethod(selectedOrder) !== "COD") {
      toast.error("Only COD orders can be marked as paid.");
      setConfirmCodOpen(false);
      return;
    }

    if (getPaymentStatus(selectedOrder) !== "PENDING") {
      toast.error("This order is not pending payment.");
      setConfirmCodOpen(false);
      return;
    }

    if (getOrderStatus(selectedOrder) === "cancelled") {
      toast.error("Cancelled orders cannot be marked as paid.");
      setConfirmCodOpen(false);
      return;
    }

    const orderId = selectedOrder._id;

    setPaymentUpdating(true);

    try {
      const updated = await markCodOrderAsPaid(orderId);

      const mergedOrder = {
        ...selectedOrder,
        ...updated,
        customerName:
          updated.customerName && updated.customerName !== "Customer"
            ? updated.customerName
            : selectedOrder.customerName,
        customerEmail:
          updated.customerEmail || selectedOrder.customerEmail,
        customerId:
          updated.customerId || selectedOrder.customerId,
      };

      setSelectedOrder(mergedOrder);

      setOrders((previous) =>
        previous.map((order) =>
          order._id === orderId
            ? { ...order, ...mergedOrder }
            : order
        )
      );

      setConfirmCodOpen(false);
      toast.success("COD payment marked as paid successfully.");
    } catch (err) {
      toast.error(
        err.response?.data?.message ||
          err.message ||
          "Could not update COD payment status."
      );
    } finally {
      setPaymentUpdating(false);
    }
  };

  // TABLE COLUMNS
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
            getPaymentStatus(row) === "PAID"
              ? "bg-success/15 text-success"
              : getPaymentStatus(row) === "REFUNDED"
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
        const currentStatus = getOrderStatus(row);
        const availableStatuses = getAvailableStatuses(row);

        const hasNextStatus = availableStatuses.some(
          (status) => status !== currentStatus
        );

        return (
          <select
            value={currentStatus}
            disabled={isUpdating || !hasNextStatus}
            onChange={(event) =>
              handleStatusChange(row._id, event.target.value)
            }
            aria-label={`Status for ${row.orderNumber}`}
            title={
              !hasNextStatus
                ? "No valid status updates available"
                : "Update order status"
            }
            className="h-9 rounded-[8px] border border-bone bg-surface px-2.5 text-xs font-medium capitalize text-ink focus:border-primary focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
          >
            {availableStatuses.map((status) => (
              <option key={status} value={status}>
                {formatOrderStatus(status)}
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
          onClick={() => handleViewOrder(row._id)}
          aria-label={`Inspect order ${row.orderNumber}`}
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-[8px] border border-bone text-ink hover:bg-bg"
        >
          <Eye className="h-4 w-4" />
        </button>
      ),
    },
  ];

  const canMarkCodAsPaid =
    selectedOrder &&
    getPaymentMethod(selectedOrder) === "COD" &&
    getPaymentStatus(selectedOrder) === "PENDING" &&
    getOrderStatus(selectedOrder) !== "cancelled";

  return (
    <div className="space-y-6">
      {/* PAGE HEADING */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
          Fulfilment
        </p>

        <h1 className="mt-1 font-serif text-3xl font-semibold text-ink">
          Orders ({totalOrders})
        </h1>
      </div>

      {/* FILTERS */}
      <div className="space-y-3 rounded-[12px] border border-bone bg-surface p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />

            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setCurrentPage(1);
              }}
              placeholder="Order #, customer..."
              aria-label="Search orders"
              className="h-11 w-full rounded-[8px] border border-bone bg-bg pl-9 pr-3 text-sm text-ink focus:border-primary focus:bg-surface focus:outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              setCurrentPage(1);
            }}
            aria-label="Filter by order status"
            className="h-11 w-full rounded-[8px] border border-bone bg-bg px-3 text-sm text-ink focus:border-primary focus:outline-none"
          >
            <option value="all">All order statuses</option>

            {ORDER_STATUSES.map((status) => (
              <option key={status} value={status}>
                {formatOrderStatus(status)}
              </option>
            ))}
          </select>

          <select
            value={paymentFilter}
            onChange={(event) => {
              setPaymentFilter(event.target.value);
              setCurrentPage(1);
            }}
            aria-label="Filter by payment status"
            className="h-11 w-full rounded-[8px] border border-bone bg-bg px-3 text-sm text-ink focus:border-primary focus:outline-none"
          >
            <option value="all">All payment statuses</option>
            <option value="paid">Paid</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
            <option value="refunded">Refunded</option>
          </select>

          <label className="flex h-11 min-w-0 items-center gap-2 rounded-[8px] border border-bone bg-bg px-3 text-xs font-medium text-muted focus-within:border-primary">
            <span className="shrink-0">From</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(event) => {
                const nextFrom = event.target.value;
                setDateFrom(nextFrom);
                if (nextFrom && dateTo && dateTo < nextFrom) {
                  setDateTo("");
                }
                setCurrentPage(1);
              }}
              aria-label="Filter from date"
              className="h-full w-full min-w-0 bg-transparent text-sm text-ink focus:outline-none"
            />
          </label>

          <label className="flex h-11 min-w-0 items-center gap-2 rounded-[8px] border border-bone bg-bg px-3 text-xs font-medium text-muted focus-within:border-primary">
            <span className="shrink-0">To</span>
            <input
              type="date"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(event) => {
                setDateTo(event.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter to date"
              className="h-full w-full min-w-0 bg-transparent text-sm text-ink focus:outline-none"
            />
          </label>
        </div>

        {(search ||
          statusFilter !== "all" ||
          paymentFilter !== "all" ||
          dateFrom ||
          dateTo) && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setStatusFilter("all");
                setPaymentFilter("all");
                setDateFrom("");
                setDateTo("");
                setCurrentPage(1);
              }}
              className="min-h-[36px] cursor-pointer text-xs font-semibold text-primary underline underline-offset-4 hover:text-accent-text"
            >
              Clear order filters
            </button>
          </div>
        )}
      </div>

      {/* ORDERS TABLE */}
      {error ? (
        <ErrorState
          message={error}
          onRetry={loadOrders}
        />
      ) : loading ? (
        <TableSkeleton rows={6} cols={6} />
      ) : (
        <>
          {/* Mobile Order Cards */}
          <div className="space-y-3 md:hidden">
            {orders.length === 0 ? (
              <div className="rounded-[12px] border border-border bg-white p-8 text-center text-[15px] text-muted">
                No orders match your filters.
              </div>
            ) : (
              orders.map((row) => {
                const isUpdating = updatingOrderId === row._id;
                const currentStatus = getOrderStatus(row);
                const availableStatuses = getAvailableStatuses(row);
                const hasNextStatus = availableStatuses.some(
                  (status) => status !== currentStatus
                );

                return (
                  <article
                    key={row._id}
                    className="space-y-3 rounded-[14px] border border-border bg-white p-4 shadow-[0_4px_16px_rgba(16,32,45,0.05)]"
                  >
                    <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
                      <div className="min-w-0">
                        <p className="break-all text-[15px] font-semibold text-ink">
                          {row.orderNumber}
                        </p>
                        <p className="text-[14px] text-muted">
                          {formatDate(row.createdAt)}
                        </p>
                      </div>
                      <span className="shrink-0 text-[16px] font-semibold text-ink tabular-nums">
                        {formatCurrency(row.totalAmount)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[14px]">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-ink">
                          {row.customerName || "Customer"}
                        </p>
                        <p className="truncate text-muted">
                          {row.customerEmail || "No email available"}
                        </p>
                      </div>
                      <span
                        className={`inline-block shrink-0 rounded-[6px] px-2.5 py-1 text-[13px] font-semibold capitalize ${
                          getPaymentStatus(row) === "PAID"
                            ? "bg-success/15 text-success"
                            : getPaymentStatus(row) === "REFUNDED"
                            ? "bg-sale/10 text-sale"
                            : "bg-border text-ink"
                        }`}
                      >
                        {row.paymentMethod} · {row.paymentStatus}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <select
                        value={currentStatus}
                        disabled={isUpdating || !hasNextStatus}
                        onChange={(event) =>
                          handleStatusChange(row._id, event.target.value)
                        }
                        aria-label={`Status for ${row.orderNumber}`}
                        className="h-11 min-w-0 flex-1 rounded-[10px] border border-border bg-white px-3 text-[14px] font-medium capitalize text-ink focus:border-accent focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {availableStatuses.map((status) => (
                          <option key={status} value={status}>
                            {formatOrderStatus(status)}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => handleViewOrder(row._id)}
                        aria-label={`Inspect order ${row.orderNumber}`}
                        className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-[10px] border border-border bg-white px-3.5 text-[14px] font-medium text-ink hover:border-accent hover:bg-surface-alt"
                      >
                        <Eye className="h-4 w-4" aria-hidden="true" />
                        Details
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </div>

          <div className="hidden md:block">
            <DataTable
              columns={columns}
              data={orders}
              emptyMessage="No orders match your filters."
            />
          </div>
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
          />
        </>
      )}

      {/* ORDER DETAILS MODAL */}
      <Modal
        isOpen={Boolean(selectedOrder) || detailsLoading}
        onClose={() => {
          if (paymentUpdating) return;

          detailsRequestIdRef.current += 1;
          setSelectedOrder(null);
          setDetailsLoading(false);
        }}
        title={
          selectedOrder
            ? `Order ${selectedOrder.orderNumber}`
            : "Order Details"
        }
        maxWidthClass="max-w-xl"
      >
        {detailsLoading ? (
          <div className="py-10 text-center text-muted">
            Loading order details...
          </div>
        ) : selectedOrder ? (
          <div className="space-y-4 text-sm">
            {/* CUSTOMER AND PAYMENT */}
            <div className="flex flex-wrap justify-between gap-2 rounded-[8px] border border-bone bg-bg p-3.5">
              <div>
                <p className="font-semibold text-ink">
                  {selectedOrder.customerName || "Customer"}
                </p>
                <p className="text-xs text-muted">
                  {selectedOrder.customerEmail || "No email available"}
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

            {/* ORDER INFORMATION */}
            <div className="grid grid-cols-2 gap-3 rounded-[8px] border border-bone p-3.5">
              <div className="min-w-0">
                <p className="text-xs text-muted">Order Number</p>
                <p className="mt-1 break-all font-medium text-ink">
                  {selectedOrder.orderNumber}
                </p>
              </div>

              <div>
                <p className="text-xs text-muted">Order Date</p>
                <p className="mt-1 font-medium text-ink">
                  {formatDate(selectedOrder.createdAt)}
                </p>
              </div>

              <div>
                <p className="text-xs text-muted">Order Status</p>
                <p className="mt-1 font-medium text-ink">
                  {formatOrderStatus(selectedOrder.orderStatus)}
                </p>
              </div>

              <div>
                <p className="text-xs text-muted">Payment Method</p>
                <p className="mt-1 font-medium text-ink">
                  {selectedOrder.paymentMethod}
                </p>
              </div>
            </div>

            {/* ITEMS */}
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

            {/* SHIPPING ADDRESS */}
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
                  Phone: {selectedOrder.shippingAddress.phone}
                </p>
              </div>
            )}

            {/* COUPON */}
            {selectedOrder.couponCode && (
              <div className="flex justify-between gap-3 rounded-[8px] border border-bone bg-bg p-3">
                <div>
                  <p className="text-xs text-muted">
                    Applied Coupon
                  </p>
                  <p className="mt-1 font-semibold text-ink">
                    {selectedOrder.couponCode}
                  </p>
                </div>

                <span className="font-semibold text-success">
                  -{formatCurrency(selectedOrder.discount)}
                </span>
              </div>
            )}

            {/* PRICE SUMMARY */}
            <div className="space-y-3 border-t border-bone pt-3">
              <div className="flex justify-between">
                <span className="text-muted">Subtotal</span>
                <span>
                  {formatCurrency(selectedOrder.subtotal)}
                </span>
              </div>

              <div className="flex justify-between">
                <span className="text-muted">Shipping</span>
                <span>
                  {formatCurrency(
                    selectedOrder.shippingFee ??
                      selectedOrder.deliveryCharge ??
                      0
                  )}
                </span>
              </div>

              <div className="flex justify-between">
                <span className="text-muted">Discount</span>
                <span className="text-success">
                  -{formatCurrency(selectedOrder.discount)}
                </span>
              </div>

              <div className="flex justify-between border-t border-bone pt-3 font-semibold text-ink">
                <span>Total</span>
                <span>
                  {formatCurrency(selectedOrder.totalAmount)}
                </span>
              </div>
            </div>

            {/* PAYMENT REFERENCE */}
            {selectedOrder.paymentId && (
              <div className="rounded-[8px] border border-bone p-3">
                <p className="text-xs text-muted">Payment ID</p>
                <p className="mt-1 break-all font-medium text-ink">
                  {selectedOrder.paymentId}
                </p>
              </div>
            )}

            {/* MARK COD AS PAID */}
            {canMarkCodAsPaid && (
              <div className="border-t border-bone pt-4">
                <div className="mb-3 rounded-[8px] border border-bone bg-bg p-3">
                  <p className="font-semibold text-ink">
                    Cash on Delivery Payment Pending
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    Confirm payment only after receiving the cash.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setConfirmCodOpen(true)}
                  disabled={paymentUpdating}
                  className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-[8px] bg-success px-4 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {paymentUpdating
                    ? "Updating payment..."
                    : "Mark COD as Paid"}
                </button>
              </div>
            )}

            {/* PAID CONFIRMATION */}
            {getPaymentStatus(selectedOrder) === "PAID" && (
              <div className="flex items-center gap-2 rounded-[8px] border border-success/20 bg-success/10 p-3 text-success">
                <CheckCircle2 className="h-5 w-5 shrink-0" />
                <span className="font-semibold">
                  Payment successfully received.
                </span>
              </div>
            )}

            {/* DOWNLOAD PDF INVOICE */}
            <div className="border-t border-border pt-3">
              <button
                type="button"
                disabled={downloadingInvoice}
                onClick={async () => {
                  if (!selectedOrder?._id || downloadingInvoice) return;
                  setDownloadingInvoice(true);
                  try {
                    await downloadOrderInvoice(
                      selectedOrder._id,
                      selectedOrder.orderNumber
                    );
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
                }}
                className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-primary bg-white px-4 py-2.5 text-[14px] font-medium text-primary transition hover:bg-surface-alt disabled:cursor-not-allowed disabled:opacity-55"
              >
                {downloadingInvoice ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="h-4 w-4" aria-hidden="true" />
                )}
                {downloadingInvoice ? "Preparing PDF..." : "Download PDF Invoice"}
              </button>
            </div>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        isOpen={confirmCodOpen}
        onClose={() => {
          if (!paymentUpdating) setConfirmCodOpen(false);
        }}
        onConfirm={handleMarkCodAsPaid}
        isLoading={paymentUpdating}
        variant="primary"
        title="Confirm COD Payment"
        message={
          selectedOrder
            ? `Confirm that you have received ${formatCurrency(
                selectedOrder.totalAmount
              )} for order ${selectedOrder.orderNumber}?`
            : ""
        }
        confirmLabel="Mark as Paid"
      />
    </div>
  );
}
