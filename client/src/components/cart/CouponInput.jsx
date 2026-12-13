import { useState } from "react";
import { Tag, X } from "lucide-react";
import Button from "../common/Button";

export default function CouponInput({
  appliedCoupon,
  onApply,
  onRemove,
  disabled = false,
}) {
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleApply = async (e) => {
    e.preventDefault();
    if (!code.trim()) return;
    setLoading(true);
    setError("");
    try {
      await onApply(code.trim().toUpperCase());
      setCode("");
    } catch (err) {
      setError(err.message || "Could not apply coupon.");
    } finally {
      setLoading(false);
    }
  };

  if (appliedCoupon) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-[8px] border border-success/35 bg-success/10 px-3.5 py-2.5 text-xs">
        <div className="flex items-center gap-2 text-success font-semibold">
          <Tag className="h-3.5 w-3.5" />
          <span>{appliedCoupon.code} applied</span>
        </div>
        <button
          type="button"
          onClick={onRemove}
          aria-label="Remove applied coupon"
          className="flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded text-ink hover:bg-bone/50 cursor-pointer"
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
          placeholder="Coupon code (e.g. WELCOME2000)"
          aria-label="Coupon code"
          className="h-11 flex-1 rounded-[8px] border border-bone bg-bg px-3 text-xs font-medium uppercase tracking-wide text-ink placeholder:normal-case placeholder:tracking-normal placeholder:text-muted focus:border-primary focus:bg-surface focus:outline-none"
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
      {error && <p className="mt-1.5 text-xs font-medium text-sale">{error}</p>}
    </div>
  );
}
