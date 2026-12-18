import { useState } from "react";
import { Tag, X } from "lucide-react";
import Button from "../common/Button";
import CouponSuggestions from "./CouponSuggestions";

export default function CouponInput({
  appliedCoupon,
  onApply,
  onRemove,
  subtotal = 0,
  disabled = false,
}) {
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const applyNormalizedCode = async (rawCode) => {
    const normalized = String(rawCode || "").trim().toUpperCase();
    if (!/^[A-Z0-9_-]{3,20}$/.test(normalized)) {
      setError("Enter a valid 3–20 character coupon code (letters, numbers, - or _).");
      return;
    }
    setLoading(true);
    setError("");
    try {
      await onApply(normalized);
      setCode("");
    } catch (err) {
      setError(err.message || "Could not apply coupon.");
    } finally {
      setLoading(false);
    }
  };

  const handleApply = async (e) => {
    e.preventDefault();
    await applyNormalizedCode(code);
  };

  if (appliedCoupon) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-[10px] border border-primary/30 bg-surface-alt px-3.5 py-2.5 text-[14px]">
        <div className="flex items-center gap-2 font-semibold text-primary">
          <Tag className="h-3.5 w-3.5 text-accent" />
          <span>{appliedCoupon.code} applied</span>
        </div>
        <button
          type="button"
          onClick={onRemove}
          aria-label="Remove applied coupon"
          className="flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded text-ink hover:bg-border/40 cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <div>
      <form onSubmit={handleApply} className="flex gap-2">
        <input
          id="coupon-code"
          name="couponCode"
          type="text"
          value={code}
          onChange={(e) => {
            setCode(e.target.value.toUpperCase());
            setError("");
          }}
          disabled={disabled || loading}
          placeholder="Coupon code"
          aria-label="Coupon code"
          className="h-11 min-w-0 flex-1 rounded-[10px] border border-border bg-white px-3 text-[14px] font-medium uppercase tracking-wide text-ink placeholder:normal-case placeholder:tracking-normal placeholder:text-muted focus:border-accent focus:outline-none"
        />
        <Button
          type="submit"
          variant="secondary"
          disabled={disabled || !code.trim()}
          isLoading={loading}
        >
          Apply
        </Button>
      </form>
      {error && <p className="mt-1.5 text-[14px] font-medium text-sale">{error}</p>}

      <CouponSuggestions
        subtotal={subtotal}
        appliedCode={appliedCoupon?.code || ""}
        onSelectCoupon={applyNormalizedCode}
        disabled={disabled || loading}
      />
    </div>
  );
}
