import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Edit2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  createCoupon,
  deleteCoupon,
  getCoupons,
  updateCoupon,
} from "../../services/couponService";
import { couponSchema } from "../../utils/validators";
import { formatCurrency } from "../../utils/formatCurrency";
import { formatDate } from "../../utils/formatDate";
import { usePageTitle } from "../../utils/usePageTitle";
import DataTable from "../../components/admin/DataTable";
import Modal from "../../components/common/Modal";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import Input from "../../components/common/Input";
import Button from "../../components/common/Button";
import { TableSkeleton } from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";

function CouponForm({ defaultValues, onSubmit, onCancel }) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(couponSchema),
    defaultValues: {
      code: "",
      description: "",
      discountType: "flat",
      value: 1000,
      minOrderAmount: 10000,
      maxDiscount: 5000,
      expiresAt: "2027-03-31",
      isActive: true,
      ...defaultValues,
    },
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <Input
        label="Coupon code"
        placeholder="NIVAAS1500"
        error={errors.code?.message}
        {...register("code")}
      />
      <Input
        label="Description"
        placeholder="Flat ₹1,500 off on orders above ₹15,000"
        error={errors.description?.message}
        {...register("description")}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="coupon-type"
            className="mb-1.5 block text-sm font-medium text-ink"
          >
            Discount type
          </label>
          <select
            id="coupon-type"
            {...register("discountType")}
            className="h-11 w-full rounded-[8px] border border-bone bg-surface px-3 text-sm text-ink focus:border-primary focus:outline-none"
          >
            <option value="flat">Flat amount (INR)</option>
            <option value="percent">Percentage (%)</option>
          </select>
        </div>
        <Input
          label="Discount value"
          type="number"
          error={errors.value?.message}
          {...register("value")}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Minimum order (INR)"
          type="number"
          error={errors.minOrderAmount?.message}
          {...register("minOrderAmount")}
        />
        <Input
          label="Expiry date"
          type="date"
          error={errors.expiresAt?.message}
          {...register("expiresAt")}
        />
      </div>

      <label className="flex cursor-pointer items-center gap-2 text-sm text-ink">
        <input
          type="checkbox"
          {...register("isActive")}
          className="h-4 w-4 accent-primary"
        />
        <span>Coupon is active</span>
      </label>

      <div className="flex justify-end gap-3 pt-2">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" isLoading={isSubmitting}>
          Save coupon
        </Button>
      </div>
    </form>
  );
}

export default function AdminCoupons() {
  usePageTitle("Admin Coupons");
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [modalMode, setModalMode] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadCoupons = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await getCoupons();
      setCoupons(list || []);
    } catch (err) {
      setError(err.message || "Could not load coupons.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCoupons();
  }, [loadCoupons]);

  const handleSave = async (values) => {
    try {
      if (modalMode?.mode === "edit") {
        await updateCoupon(modalMode.coupon._id, values);
        toast.success("Coupon updated");
      } else {
        await createCoupon(values);
        toast.success("Coupon created");
      }
      setModalMode(null);
      loadCoupons();
    } catch (err) {
      toast.error(err.message || "Could not save coupon.");
    }
  };

  const handleToggle = async (coupon) => {
    try {
      const updated = await updateCoupon(coupon._id, {
        isActive: !coupon.isActive,
      });
      setCoupons((prev) => prev.map((c) => (c._id === coupon._id ? updated : c)));
      toast.success(
        `${coupon.code} ${updated.isActive ? "activated" : "deactivated"}`
      );
    } catch (err) {
      toast.error(err.message || "Could not toggle coupon.");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteCoupon(deleteTarget._id);
      toast.success("Coupon deleted");
      setDeleteTarget(null);
      loadCoupons();
    } catch (err) {
      toast.error(err.message || "Could not delete coupon.");
    }
  };

  const columns = [
    {
      key: "code",
      header: "Code",
      render: (row) => (
        <div>
          <p className="font-mono text-sm font-bold text-primary">{row.code}</p>
          <p className="text-xs text-muted">{row.description}</p>
        </div>
      ),
    },
    {
      key: "value",
      header: "Discount",
      render: (row) => (
        <span className="font-semibold">
          {row.discountType === "percent"
            ? `${row.value}%`
            : formatCurrency(row.value)}
        </span>
      ),
    },
    {
      key: "minOrderAmount",
      header: "Min Order",
      render: (row) => <span>{formatCurrency(row.minOrderAmount)}</span>,
    },
    {
      key: "expiresAt",
      header: "Expires",
      render: (row) => <span>{formatDate(row.expiresAt)}</span>,
    },
    {
      key: "isActive",
      header: "Status",
      render: (row) => (
        <button
          type="button"
          onClick={() => handleToggle(row)}
          className={`rounded-[6px] px-2.5 py-1 text-xs font-semibold cursor-pointer ${
            row.isActive ? "bg-success/15 text-success" : "bg-bone text-muted"
          }`}
        >
          {row.isActive ? "Active" : "Inactive"}
        </button>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (row) => (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setModalMode({ mode: "edit", coupon: row })}
            aria-label={`Edit ${row.code}`}
            className="flex h-9 w-9 items-center justify-center rounded-[8px] border border-bone text-ink hover:bg-bg cursor-pointer"
          >
            <Edit2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(row)}
            aria-label={`Delete ${row.code}`}
            className="flex h-9 w-9 items-center justify-center rounded-[8px] border border-bone text-sale hover:bg-sale/5 cursor-pointer"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
            Promotions
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-ink">
            Coupons ({coupons.length})
          </h1>
        </div>
        <Button variant="primary" onClick={() => setModalMode({ mode: "add" })}>
          <Plus className="h-4 w-4" />
          Create coupon
        </Button>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={loadCoupons} />
      ) : loading ? (
        <TableSkeleton rows={5} cols={6} />
      ) : (
        <DataTable columns={columns} data={coupons} />
      )}

      <Modal
        isOpen={Boolean(modalMode)}
        onClose={() => setModalMode(null)}
        title={modalMode?.mode === "edit" ? "Edit Coupon" : "Create Coupon"}
      >
        {modalMode && (
          <CouponForm
            defaultValues={modalMode.coupon}
            onSubmit={handleSave}
            onCancel={() => setModalMode(null)}
          />
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete coupon"
        message={`Delete coupon code ${deleteTarget?.code}?`}
        confirmLabel="Delete"
      />
    </div>
  );
}
