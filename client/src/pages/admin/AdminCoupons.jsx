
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

// Convert an API coupon into values suitable for the form.
// HTML date inputs require YYYY-MM-DD.
function getCouponFormValues(coupon = {}) {
  const expiryDate = coupon.expiresAt
    ? new Date(coupon.expiresAt)
    : null;

  return {
    code: coupon.code || "",
    description: coupon.description || "",
    discountType: coupon.discountType || "flat",
    value: coupon.value ?? 1000,
    minOrderAmount: coupon.minOrderAmount ?? 10000,
    maxDiscount: coupon.maxDiscount ?? 5000,
    usageLimit: coupon.usageLimit ?? "",
    perUserLimit: coupon.perUserLimit ?? 1,
    expiresAt:
      expiryDate && !Number.isNaN(expiryDate.getTime())
        ? [
            expiryDate.getFullYear(),
            String(expiryDate.getMonth() + 1).padStart(2, "0"),
            String(expiryDate.getDate()).padStart(2, "0"),
          ].join("-")
        : "2027-03-31",
    isActive: coupon.isActive ?? true,
  };
}

function CouponForm({ defaultValues, onSubmit, onCancel }) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(couponSchema),
    defaultValues: getCouponFormValues(defaultValues),
  });

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-4"
      noValidate
    >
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

          {errors.discountType?.message && (
            <p className="mt-1 text-xs text-sale">
              {errors.discountType.message}
            </p>
          )}
        </div>

        <Input
          label="Discount value"
          type="number"
          error={errors.value?.message}
          {...register("value", { valueAsNumber: true })}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Minimum order (INR)"
          type="number"
          error={errors.minOrderAmount?.message}
          {...register("minOrderAmount", { valueAsNumber: true })}
        />

        <Input
          label="Expiry date"
          type="date"
          error={errors.expiresAt?.message}
          {...register("expiresAt")}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Maximum discount (INR)"
          type="number"
          error={errors.maxDiscount?.message}
          {...register("maxDiscount", {
            setValueAs: (value) =>
              value === "" ? null : Number(value),
          })}
        />

        <Input
          label="Total usage limit (optional)"
          type="number"
          placeholder="Unlimited"
          error={errors.usageLimit?.message}
          {...register("usageLimit", {
            setValueAs: (value) =>
              value === "" ? null : Number(value),
          })}
        />
      </div>

      <Input
        label="Usage limit per customer"
        type="number"
        error={errors.perUserLimit?.message}
        {...register("perUserLimit", { valueAsNumber: true })}
      />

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

        <Button
          type="submit"
          variant="primary"
          isLoading={isSubmitting}
        >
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

  const loadCoupons = useCallback(async (showLoader = true) => {
    if (showLoader) setLoading(true);

    setError(null);

    try {
      const list = await getCoupons();
      setCoupons(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err.message || "Could not load coupons.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function fetchCoupons() {
      try {
        const list = await getCoupons();

        if (active) {
          setCoupons(Array.isArray(list) ? list : []);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(err.message || "Could not load coupons.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    fetchCoupons();

    return () => {
      active = false;
    };
  }, []);

  const handleSave = async (values) => {
    try {
      const payload = {
        ...values,
        code: values.code.trim().toUpperCase(),
        value: Number(values.value),
        minOrderAmount: Number(values.minOrderAmount || 0),
        maxDiscount:
          values.maxDiscount === "" || values.maxDiscount == null
            ? null
            : Number(values.maxDiscount),
        usageLimit:
          values.usageLimit === "" || values.usageLimit == null
            ? null
            : Number(values.usageLimit),
        perUserLimit: Number(values.perUserLimit || 1),
      };

      if (modalMode?.mode === "edit") {
        await updateCoupon(modalMode.coupon._id, payload);
        toast.success("Coupon updated successfully.");
      } else {
        await createCoupon(payload);
        toast.success("Coupon created successfully.");
      }

      setModalMode(null);
      await loadCoupons(false);
    } catch (err) {
      toast.error(err.message || "Could not save coupon.");
    }
  };

  const handleToggle = async (coupon) => {
    try {
      const updated = await updateCoupon(coupon._id, {
        isActive: !coupon.isActive,
      });

      setCoupons((previous) =>
        previous.map((item) =>
          item._id === coupon._id ? { ...item, ...updated } : item
        )
      );

      toast.success(
        `${coupon.code} ${
          updated.isActive ? "activated" : "deactivated"
        }`
      );
    } catch (err) {
      toast.error(err.message || "Could not update coupon status.");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;

    try {
      await deleteCoupon(deleteTarget._id);

      toast.success("Coupon deleted successfully.");
      setDeleteTarget(null);

      await loadCoupons(false);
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
          <p className="font-mono text-sm font-bold text-primary">
            {row.code}
          </p>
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
      render: (row) => (
        <span>{formatCurrency(row.minOrderAmount || 0)}</span>
      ),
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
          className={`cursor-pointer rounded-[6px] px-2.5 py-1 text-xs font-semibold ${
            row.isActive
              ? "bg-success/15 text-success"
              : "bg-bone text-muted"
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
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-[8px] border border-bone text-ink hover:bg-bg"
          >
            <Edit2 className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setDeleteTarget(row)}
            aria-label={`Delete ${row.code}`}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-[8px] border border-bone text-sale hover:bg-sale/5"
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

        <Button
          variant="primary"
          onClick={() => setModalMode({ mode: "add" })}
        >
          <Plus className="h-4 w-4" />
          Create coupon
        </Button>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => loadCoupons(true)} />
      ) : loading ? (
        <TableSkeleton rows={5} cols={6} />
      ) : (
        <DataTable columns={columns} data={coupons} />
      )}

      <Modal
        isOpen={Boolean(modalMode)}
        onClose={() => setModalMode(null)}
        title={
          modalMode?.mode === "edit" ? "Edit Coupon" : "Create Coupon"
        }
      >
        {modalMode && (
          <CouponForm
            key={
              modalMode.mode === "edit"
                ? modalMode.coupon._id
                : "new-coupon"
            }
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
