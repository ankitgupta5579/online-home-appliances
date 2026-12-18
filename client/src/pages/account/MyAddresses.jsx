import { useCallback, useEffect, useState } from "react";
import { Edit2, MapPin, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import * as userService from "../../services/userService";
import { usePageTitle } from "../../utils/usePageTitle";
import AddressForm from "../../components/checkout/AddressForm";
import Modal from "../../components/common/Modal";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import Button from "../../components/common/Button";
import EmptyState from "../../components/common/EmptyState";
import ErrorState from "../../components/common/ErrorState";
import { SkeletonBlock } from "../../components/common/Loader";

export default function MyAddresses() {
  usePageTitle("Saved Addresses");
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [modalMode, setModalMode] = useState(null); // null | { mode: "add" } | { mode: "edit", address }
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadAddresses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await userService.getAddresses();
      setAddresses(list || []);
    } catch (err) {
      setError(
        err.response?.data?.message || err.message || "Could not load addresses."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    userService
      .getAddresses()
      .then((list) => {
        if (!ignore) {
          setAddresses(list || []);
          setError(null);
        }
      })
      .catch((err) => {
        if (!ignore) {
          setError(
            err.response?.data?.message || err.message || "Could not load addresses."
          );
        }
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, []);

  const handleSave = async (values) => {
    try {
      if (modalMode?.mode === "edit") {
        await userService.updateAddress(modalMode.address._id, values);
        toast.success("Address updated");
      } else {
        await userService.addAddress(values);
        toast.success("Address added");
      }
      setModalMode(null);
      loadAddresses();
    } catch (err) {
      toast.error(
        err.response?.data?.message || err.message || "Could not save address."
      );
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await userService.deleteAddress(deleteTarget._id);
      toast.success("Address removed");
      setDeleteTarget(null);
      loadAddresses();
    } catch (err) {
      toast.error(
        err.response?.data?.message || err.message || "Could not remove address."
      );
    }
  };

  if (error) return <ErrorState message={error} onRetry={loadAddresses} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="font-serif text-xl font-semibold text-ink">
          Saved Addresses
        </h2>
        <Button variant="primary" onClick={() => setModalMode({ mode: "add" })}>
          <Plus className="h-4 w-4" />
          Add new address
        </Button>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <SkeletonBlock className="h-36 w-full" />
          <SkeletonBlock className="h-36 w-full" />
        </div>
      ) : addresses.length === 0 ? (
        <EmptyState
          icon={MapPin}
          title="No saved addresses"
          description="Save a home or office delivery address for faster checkout."
          actionLabel="Add address"
          onAction={() => setModalMode({ mode: "add" })}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {addresses.map((addr) => (
            <article
              key={addr._id}
              className="flex flex-col justify-between rounded-[12px] border border-bone bg-surface p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-ink">
                    {addr.label}
                  </span>
                  {addr.isDefault && (
                    <span className="rounded-[6px] bg-bone px-2 py-0.5 text-[11px] font-semibold text-ink">
                      Default
                    </span>
                  )}
                </div>
                <p className="mt-2 text-sm font-medium text-ink">
                  {addr.fullName}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  {addr.line1}
                  {addr.line2 ? `, ${addr.line2}` : ""}
                  <br />
                  {addr.city}, {addr.state} — {addr.pincode}
                </p>
                <p className="mt-2 text-xs text-muted">Phone: {addr.phone}</p>
              </div>

              <div className="mt-4 flex items-center gap-3 border-t border-bone pt-3">
                <button
                  type="button"
                  onClick={() => setModalMode({ mode: "edit", address: addr })}
                  className="inline-flex min-h-[44px] items-center gap-1.5 px-2 text-xs font-medium text-primary hover:underline cursor-pointer"
                >
                  <Edit2 className="h-3.5 w-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(addr)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 px-2 text-xs font-medium text-sale hover:underline cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        isOpen={Boolean(modalMode)}
        onClose={() => setModalMode(null)}
        title={modalMode?.mode === "edit" ? "Edit address" : "Add delivery address"}
      >
        {modalMode && (
          <AddressForm
            defaultValues={modalMode.address}
            onSubmit={handleSave}
            onCancel={() => setModalMode(null)}
          />
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete address"
        message={`Remove "${deleteTarget?.label}" from your saved addresses?`}
        confirmLabel="Delete"
      />
    </div>
  );
}
