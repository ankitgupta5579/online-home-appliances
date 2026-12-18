import { useCallback, useEffect, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Edit2, Plus, Search, Sparkles, Tag, Trash2 } from "lucide-react";
import { toast } from "sonner";

import {
  createCoupon,
  deleteCoupon,
  getCoupons,
  updateCoupon,
} from "../../services/couponService";

import {
  buildCouponSchema,
  getTodayDateInputValue,
} from "../../utils/validators";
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

function getDefaultExpiryDateInput(daysFromToday = 30) {
  const date = new Date();
  date.setDate(date.getDate() + daysFromToday);
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function isCouponExpired(coupon) {
  if (!coupon?.expiresAt) return false;
  const expiry = new Date(coupon.expiresAt);
  return !Number.isNaN(expiry.getTime()) && expiry <= new Date();
}

function getCouponLifecycleStatus(coupon) {
  if (isCouponExpired(coupon)) return "expired";
  return coupon?.isActive ? "active" : "inactive";
}

// Convert an API coupon into form values (HTML date input expects YYYY-MM-DD).
function getCouponFormValues(coupon = {}) {
  const expiryDate = coupon.expiresAt ? new Date(coupon.expiresAt) : null;
  const discountType = coupon.discountType || "flat";

  return {
    code: coupon.code || "",
    description: coupon.description || "",
    discountType,
    value: coupon.value ?? 1000,
    minOrderAmount: coupon.minOrderAmount ?? 10000,
    maxDiscount:
      discountType === "percent" ? (coupon.maxDiscount ?? 3000) : null,
    usageLimit: coupon.usageLimit ?? "",
    perUserLimit: coupon.perUserLimit ?? 1,
    expiresAt:
      expiryDate && !Number.isNaN(expiryDate.getTime())
        ? [
            expiryDate.getUTCFullYear(),
            String(expiryDate.getUTCMonth() + 1).padStart(2, "0"),
            String(expiryDate.getUTCDate()).padStart(2, "0"),
          ].join("-")
        : getDefaultExpiryDateInput(30),
    isActive: coupon.isActive ?? true,
  };
}

const COUPON_PRESETS = [
  {
    label: "Flat ₹1,000 Off",
    values: {
      code: "NIVAAS1000",
      description: "Flat ₹1,000 off on orders above ₹10,000",
      discountType: "flat",
      value: 1000,
      minOrderAmount: 10000,
      maxDiscount: null,
      usageLimit: "",
      perUserLimit: 1,
      isActive: true,
    },
  },
  {
    label: "10% Festive Off",
    values: {
      code: "FESTIVE10",
      description: "10% off up to ₹3,000 on orders above ₹15,000",
      discountType: "percent",
      value: 10,
      minOrderAmount: 15000,
      maxDiscount: 3000,
      usageLimit: 100,
      perUserLimit: 1,
      isActive: true,
    },
  },
];

function CouponForm({ defaultValues, isEdit, onSubmit, onCancel }) {
  const schema = useMemo(
    () => buildCouponSchema({ requireFutureExpiry: !isEdit }),
    [isEdit]
  );

  const {
    register,
    control,
    setValue,
    reset,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    mode: "onTouched",
    reValidateMode: "onChange",
    defaultValues: getCouponFormValues(defaultValues),
  });

  const watched = useWatch({ control });
  const discountType = watched.discountType || "flat";
  const isPercent = discountType === "percent";
  const numericValue = Number(watched.value);
  const numericMinOrder = Number(watched.minOrderAmount || 0);
  const numericMaxCap =
    watched.maxDiscount === "" || watched.maxDiscount == null
      ? null
      : Number(watched.maxDiscount);
  const numericUsageLimit =
    watched.usageLimit === "" || watched.usageLimit == null
      ? null
      : Number(watched.usageLimit);
  const numericPerUser = Number(watched.perUserLimit || 1);
  const codeField = register("code");

  const handleDiscountTypeChange = (event) => {
    const nextType = event.target.value;
    setValue("discountType", nextType, { shouldValidate: true });

    if (nextType === "flat") {
      setValue("maxDiscount", null, { shouldValidate: true });
      if (Number.isFinite(numericValue) && numericValue <= 100) {
        setValue("value", 1000, { shouldValidate: false });
      }
    } else {
      if (!Number.isFinite(numericValue) || numericValue > 100) {
        setValue("value", 10, { shouldValidate: false });
      }
      if (watched.maxDiscount == null || watched.maxDiscount === "") {
        setValue("maxDiscount", 3000, { shouldValidate: false });
      }
    }
  };

  const applyPreset = (preset) => {
    reset({
      ...preset.values,
      expiresAt: watched.expiresAt || getDefaultExpiryDateInput(30),
    });
  };

  // Build plain-English summary so admin confirms the exact discount rule.
  const previewText = useMemo(() => {
    const validDiscount = Number.isFinite(numericValue) && numericValue > 0;
    const discountPart = validDiscount
      ? isPercent
        ? `${numericValue}% off${
            numericMaxCap && Number.isFinite(numericMaxCap)
              ? ` (up to ${formatCurrency(numericMaxCap)})`
              : " (no max cap)"
          }`
        : `${formatCurrency(numericValue)} flat off`
      : "Enter a discount value";

    const minOrderPart =
      numericMinOrder > 0
        ? `on orders ${formatCurrency(numericMinOrder)}+`
        : "on any order value";

    const limitPart =
      numericUsageLimit && Number.isFinite(numericUsageLimit)
        ? `${numericUsageLimit} total uses`
        : "Unlimited total uses";

    const perUserPart =
      Number.isFinite(numericPerUser) && numericPerUser >= 1
        ? `${numericPerUser} use${numericPerUser > 1 ? "s" : ""} per customer`
        : "1 use per customer";

    return `${discountPart} ${minOrderPart} · ${perUserPart} · ${limitPart}`;
  }, [
    isPercent,
    numericMaxCap,
    numericMinOrder,
    numericPerUser,
    numericUsageLimit,
    numericValue,
  ]);

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-4"
      noValidate
    >
      {!isEdit && (
        <div className="flex flex-wrap items-center gap-2 rounded-[10px] border border-bone bg-bg px-3.5 py-2.5">
          <span className="inline-flex items-center gap-1 text-xs font-medium text-muted">
            <Sparkles className="h-3.5 w-3.5 text-accent-text" />
            Quick template:
          </span>
          {COUPON_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => applyPreset(preset)}
              className="rounded-[6px] border border-bone bg-surface px-2.5 py-1 text-xs font-medium text-ink transition-colors hover:border-primary hover:text-primary cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>
      )}

      {/* Live Rule Preview */}
      <div className="rounded-[10px] border border-border bg-surface-alt px-4 py-3">
        <div className="flex items-center gap-2">
          <Tag className="h-3.5 w-3.5 text-accent-text" />
          <span className="font-mono text-xs font-bold tracking-wider text-primary">
            {(watched.code || "COUPONCODE").toUpperCase()}
          </span>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-ink">{previewText}</p>
      </div>

      <Input
        label="Coupon code"
        placeholder="e.g., NIVAAS1500"
        helperText="3–20 characters: uppercase letters, numbers, - or _ (no spaces)"
        error={errors.code?.message}
        {...codeField}
        onChange={(event) => {
          event.target.value = event.target.value.toUpperCase();
          codeField.onChange(event);
        }}
      />

      <Input
        label="Description"
        placeholder="e.g., Flat ₹1,500 off on orders above ₹15,000"
        helperText="Shown to admin and included on customer checkout summaries"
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
            {...register("discountType", {
              onChange: handleDiscountTypeChange,
            })}
            className="h-11 w-full rounded-[8px] border border-bone bg-surface px-3 text-sm text-ink focus:border-primary focus:outline-none"
          >
            <option value="flat">Flat amount (₹ INR)</option>
            <option value="percent">Percentage (%)</option>
          </select>

          {errors.discountType?.message && (
            <p className="mt-1 text-xs text-sale">
              {errors.discountType.message}
            </p>
          )}
        </div>

        <Input
          label={isPercent ? "Discount percentage (%)" : "Discount amount (₹)"}
          type="number"
          min={isPercent ? 1 : 1}
          max={isPercent ? 100 : undefined}
          placeholder={isPercent ? "10" : "1000"}
          helperText={isPercent ? "Enter a value from 1 to 100" : "Exact rupee discount"}
          error={errors.value?.message}
          {...register("value")}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Minimum cart order (₹)"
          type="number"
          min={0}
          placeholder="0"
          helperText="Set 0 for no minimum order requirement"
          error={errors.minOrderAmount?.message}
          {...register("minOrderAmount")}
        />

        <Input
          label="Expiry date"
          type="date"
          min={isEdit ? undefined : getTodayDateInputValue()}
          helperText="Valid through 11:59 PM on this date"
          error={errors.expiresAt?.message}
          {...register("expiresAt")}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {isPercent && (
          <Input
            label="Maximum discount cap (₹, optional)"
            type="number"
            min={1}
            placeholder="No cap"
            helperText="Leave empty for unlimited % discount"
            error={errors.maxDiscount?.message}
            {...register("maxDiscount")}
          />
        )}

        <Input
          label="Total usage limit (optional)"
          type="number"
          min={1}
          placeholder="Unlimited"
          helperText="Total redemptions across all shoppers"
          error={errors.usageLimit?.message}
          {...register("usageLimit")}
        />

        <Input
          label="Uses per customer"
          type="number"
          min={1}
          placeholder="1"
          helperText="Max times a single customer can redeem"
          error={errors.perUserLimit?.message}
          {...register("perUserLimit")}
        />
      </div>

      <label className="flex cursor-pointer items-center gap-2 text-sm text-ink">
        <input
          type="checkbox"
          {...register("isActive")}
          className="h-4 w-4 accent-primary"
        />
        <span>Coupon is active and redeemable</span>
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
          {isEdit ? "Update coupon" : "Create coupon"}
        </Button>
      </div>
    </form>
  );
}

export default function AdminCoupons() {
  usePageTitle("Admin Coupons");

  const [coupons, setCoupons] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [modalMode, setModalMode] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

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
        description: values.description.trim(),
        value: Number(values.value),
        minOrderAmount: Number(values.minOrderAmount || 0),
        maxDiscount:
          values.discountType === "flat" ||
          values.maxDiscount === "" ||
          values.maxDiscount == null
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
        `${coupon.code} ${updated.isActive ? "activated" : "deactivated"}`
      );
    } catch (err) {
      toast.error(err.message || "Could not update coupon status.");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);

    try {
      await deleteCoupon(deleteTarget._id);
      toast.success("Coupon deleted successfully.");
      setDeleteTarget(null);
      await loadCoupons(false);
    } catch (err) {
      toast.error(
        err.response?.data?.message || err.message || "Could not delete coupon."
      );
    } finally {
      setDeleting(false);
    }
  };

  const counts = useMemo(() => {
    const summary = { all: coupons.length, active: 0, inactive: 0, expired: 0 };
    for (const coupon of coupons) {
      const state = getCouponLifecycleStatus(coupon);
      summary[state] += 1;
    }
    return summary;
  }, [coupons]);

  const filteredCoupons = useMemo(() => {
    const query = search.trim().toLowerCase();
    return coupons.filter((coupon) => {
      const state = getCouponLifecycleStatus(coupon);
      if (statusFilter !== "all" && state !== statusFilter) return false;
      if (!query) return true;
      return (
        String(coupon.code || "").toLowerCase().includes(query) ||
        String(coupon.description || "").toLowerCase().includes(query)
      );
    });
  }, [coupons, search, statusFilter]);

  const columns = [
    {
      key: "code",
      header: "Code",
      render: (row) => (
        <div className="min-w-[180px]">
          <p className="font-mono text-sm font-bold text-primary">
            {row.code}
          </p>
          <p className="mt-0.5 text-xs text-muted">{row.description}</p>
        </div>
      ),
    },
    {
      key: "value",
      header: "Discount",
      render: (row) => (
        <div>
          <span className="font-semibold">
            {row.discountType === "percent"
              ? `${row.value}% OFF`
              : `${formatCurrency(row.value)} OFF`}
          </span>
          {row.discountType === "percent" && row.maxDiscount != null && (
            <p className="text-xs text-muted">
              Up to {formatCurrency(row.maxDiscount)}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "minOrderAmount",
      header: "Min Order",
      render: (row) => (
        <span>
          {row.minOrderAmount > 0 ? formatCurrency(row.minOrderAmount) : "None"}
        </span>
      ),
    },
    {
      key: "usageCount",
      header: "Usage",
      render: (row) => (
        <div>
          <span className="font-medium">
            {row.usageCount || 0} / {row.usageLimit ?? "Unlimited"}
          </span>
          <p className="text-xs text-muted">
            {row.perUserLimit || 1} / customer
          </p>
        </div>
      ),
    },
    {
      key: "expiresAt",
      header: "Expires",
      render: (row) => (
        <span className={isCouponExpired(row) ? "text-sale font-medium" : ""}>
          {formatDate(row.expiresAt)}
        </span>
      ),
    },
    {
      key: "isActive",
      header: "Status",
      render: (row) => {
        const expired = isCouponExpired(row);
        if (expired) {
          return (
            <span className="inline-flex rounded-[6px] bg-sale/10 px-2.5 py-1 text-xs font-semibold text-sale">
              Expired
            </span>
          );
        }

        return (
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
        );
      },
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
            className="flex h-11 w-11 min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-[8px] border border-bone text-ink hover:bg-bg"
          >
            <Edit2 className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setDeleteTarget(row)}
            aria-label={`Delete ${row.code}`}
            className="flex h-11 w-11 min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-[8px] border border-bone text-sale hover:bg-sale/5"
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
            Coupons ({filteredCoupons.length})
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

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {[
            { id: "all", label: `All (${counts.all})` },
            { id: "active", label: `Active (${counts.active})` },
            { id: "inactive", label: `Inactive (${counts.inactive})` },
            { id: "expired", label: `Expired (${counts.expired})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`min-h-[40px] rounded-[8px] border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                statusFilter === tab.id
                  ? "border-primary bg-primary text-surface"
                  : "border-bone bg-surface text-ink hover:bg-bg"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search coupon code or offer..."
            aria-label="Search coupons"
            className="h-11 w-full rounded-[8px] border border-bone bg-surface pl-9 pr-3 text-sm text-ink focus:border-primary focus:outline-none"
          />
        </div>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => loadCoupons(true)} />
      ) : loading ? (
        <TableSkeleton rows={5} cols={7} />
      ) : (
        <DataTable
          columns={columns}
          data={filteredCoupons}
          emptyMessage="No coupons match your selected filter."
        />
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
            isEdit={modalMode.mode === "edit"}
            onSubmit={handleSave}
            onCancel={() => setModalMode(null)}
          />
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={handleDelete}
        isLoading={deleting}
        title="Delete coupon"
        message={`Delete coupon code ${deleteTarget?.code}?`}
        confirmLabel="Delete"
      />
    </div>
  );
}
