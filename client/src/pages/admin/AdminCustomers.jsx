import { useCallback, useEffect, useState } from "react";
import { Eye, Search, AlertTriangle } from "lucide-react";
import { toast } from "sonner";

import {
  getCustomerDetails,
  getCustomers,
  toggleCustomerStatus,
} from "../../services/userService";

import { formatCurrency } from "../../utils/formatCurrency";
import { formatDate } from "../../utils/formatDate";
import { formatOrderStatus } from "../../utils/orderStatus";
import { usePageTitle } from "../../utils/usePageTitle";

import DataTable from "../../components/admin/DataTable";
import Modal from "../../components/common/Modal";
import { TableSkeleton } from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";

export default function AdminCustomers() {
  usePageTitle("Admin Customers");

  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [detailModal, setDetailModal] = useState(null);

  const [confirmCustomer, setConfirmCustomer] = useState(null);
  const [statusUpdating, setStatusUpdating] = useState(false);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const list = await getCustomers();
      setCustomers(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(
        err.response?.data?.message || err.message || "Could not load customers."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let ignore = false;

    async function fetchCustomers() {
      setLoading(true);
      setError(null);

      try {
        const list = await getCustomers();

        if (!ignore) {
          setCustomers(Array.isArray(list) ? list : []);
        }
      } catch (err) {
        if (!ignore) {
          setError(
            err.response?.data?.message || err.message || "Could not load customers."
          );
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    fetchCustomers();

    return () => {
      ignore = true;
    };
  }, []);

  const handleConfirmStatusChange = async () => {
    if (!confirmCustomer || statusUpdating) return;

    setStatusUpdating(true);

    try {
      const updated = await toggleCustomerStatus(
        confirmCustomer._id
      );

      setCustomers((prev) =>
        prev.map((customer) =>
          customer._id === confirmCustomer._id
            ? { ...customer, ...updated }
            : customer
        )
      );

      toast.success(
        `${updated.name} has been ${
          updated.isActive ? "activated" : "suspended"
        } successfully.`
      );

      setConfirmCustomer(null);
    } catch (err) {
      toast.error(
        err.response?.data?.message ||
          err.message ||
          "Could not update customer status."
      );
    } finally {
      setStatusUpdating(false);
    }
  };

  const handleOpenDetails = async (customer) => {
    try {
      const details = await getCustomerDetails(customer._id);
      setDetailModal(details);
    } catch (err) {
      toast.error(
        err.response?.data?.message ||
          err.message ||
          "Could not load customer orders."
      );
    }
  };

  const filtered = customers.filter((customer) => {
    if (!search.trim()) return true;

    const query = search.toLowerCase();

    return (
      customer.name?.toLowerCase().includes(query) ||
      customer.email?.toLowerCase().includes(query) ||
      customer.city?.toLowerCase().includes(query)
    );
  });

  const columns = [
    {
      key: "name",
      header: "Customer",
      render: (row) => (
        <div>
          <p className="font-semibold text-ink">{row.name}</p>
          <p className="text-xs text-muted">{row.email}</p>
        </div>
      ),
    },
    {
      key: "city",
      header: "City",
      render: (row) => row.city || "—",
    },
    {
      key: "ordersCount",
      header: "Orders",
      render: (row) => <span>{row.ordersCount ?? 0}</span>,
    },
    {
      key: "totalSpent",
      header: "Total Spent",
      render: (row) => (
        <span className="font-semibold">
          {formatCurrency(row.totalSpent ?? 0)}
        </span>
      ),
    },
    {
      key: "isActive",
      header: "Account Status",
      render: (row) => (
        <button
          type="button"
          onClick={() => setConfirmCustomer(row)}
          aria-label={
            row.isActive
              ? `Suspend customer ${row.name}`
              : `Activate customer ${row.name}`
          }
          className={`inline-flex min-h-[44px] items-center rounded-[8px] px-3 py-1 text-xs font-semibold cursor-pointer ${
            row.isActive
              ? "bg-success/15 text-success"
              : "bg-sale/10 text-sale"
          }`}
        >
          {row.isActive ? "Active" : "Suspended"}
        </button>
      ),
    },
    {
      key: "actions",
      header: "History",
      render: (row) => (
        <button
          type="button"
          onClick={() => handleOpenDetails(row)}
          aria-label={`View details for ${row.name}`}
          className="flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-[8px] border border-bone text-ink hover:bg-bg cursor-pointer"
        >
          <Eye className="h-4 w-4" />
        </button>
      ),
    },
  ];

  const customerWillBeActive = !confirmCustomer?.isActive;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
          Directory
        </p>

        <h1 className="mt-1 font-serif text-3xl font-semibold text-ink">
          Customers ({filtered.length})
        </h1>
      </div>

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />

        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search customers by name, email, city..."
          aria-label="Search customers"
          className="h-11 w-full rounded-[8px] border border-bone bg-surface pl-10 pr-4 text-sm text-ink focus:border-primary focus:outline-none"
        />
      </div>

      {error ? (
        <ErrorState message={error} onRetry={loadCustomers} />
      ) : loading ? (
        <TableSkeleton rows={6} cols={6} />
      ) : (
        <DataTable columns={columns} data={filtered} />
      )}

      {/* Account status confirmation */}
      <Modal
        isOpen={Boolean(confirmCustomer)}
        onClose={() => {
          if (!statusUpdating) setConfirmCustomer(null);
        }}
        title="Confirm Account Status Change"
        maxWidthClass="max-w-md"
      >
        {confirmCustomer && (
          <div className="space-y-5">
            <div className="flex gap-3 rounded-lg border border-bone bg-bg p-4">
              <AlertTriangle className="h-6 w-6 shrink-0 text-sale" />

              <div>
                <p className="font-semibold text-ink">
                  {customerWillBeActive
                    ? "Activate this account?"
                    : "Suspend this account?"}
                </p>

                <p className="mt-1 text-sm text-muted">
                  You are about to{" "}
                  {customerWillBeActive ? "activate" : "suspend"}{" "}
                  <strong>{confirmCustomer.name}</strong>
                  {" "}({confirmCustomer.email}).
                </p>
              </div>
            </div>

            <p className="text-sm text-muted">
              {customerWillBeActive
                ? "This customer will be able to sign in and use their account again."
                : "This customer will no longer be able to sign in while the account is suspended."}
            </p>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                disabled={statusUpdating}
                onClick={() => setConfirmCustomer(null)}
                className="min-h-[44px] cursor-pointer rounded-lg border border-bone px-4 py-2.5 text-sm font-semibold text-ink hover:bg-bg disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={statusUpdating}
                onClick={handleConfirmStatusChange}
                className={`min-h-[44px] cursor-pointer rounded-lg px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50 ${
                  customerWillBeActive
                    ? "bg-success hover:opacity-90"
                    : "bg-sale hover:opacity-90"
                }`}
              >
                {statusUpdating
                  ? "Updating..."
                  : customerWillBeActive
                    ? "Confirm Activation"
                    : "Confirm Suspension"}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Customer order history */}
      <Modal
        isOpen={Boolean(detailModal)}
        onClose={() => setDetailModal(null)}
        title={detailModal?.customer?.name || "Customer Details"}
        maxWidthClass="max-w-lg"
      >
        {detailModal?.customer && (
          <div className="space-y-4 text-sm">
            <div className="rounded-[8px] border border-bone bg-bg p-4">
              <p className="font-semibold text-ink">
                {detailModal.customer.name}
              </p>

              <p className="text-xs text-muted">
                {detailModal.customer.email}
              </p>

              <p className="mt-1 text-xs text-muted">
                Phone: {detailModal.customer.phone || "—"} · City:{" "}
                {detailModal.customer.city || "—"}
              </p>

              <p className="mt-1 text-xs text-muted">
                Joined: {formatDate(detailModal.customer.joinedAt)}
              </p>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
                Order History ({detailModal.orders?.length || 0})
              </h3>

              {detailModal.orders?.length ? (
                <ul className="mt-2 divide-y divide-bone rounded-[8px] border border-bone">
                  {detailModal.orders.map((order) => (
                    <li
                      key={order._id}
                      className="flex items-center justify-between px-3.5 py-2.5"
                    >
                      <div>
                        <p className="font-medium text-ink">
                          {order.orderNumber}
                        </p>

                        <p className="text-xs text-muted">
                          {formatDate(order.createdAt)} ·{" "}
                          {formatOrderStatus(order.orderStatus)}
                        </p>
                      </div>

                      <span className="font-semibold text-ink">
                        {formatCurrency(order.totalAmount)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-muted">
                  No orders recorded.
                </p>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
