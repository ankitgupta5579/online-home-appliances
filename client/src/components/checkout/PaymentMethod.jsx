import { Banknote, CreditCard, ShieldCheck } from "lucide-react";

const METHODS = [
  {
    id: "razorpay",
    title: "Razorpay Online Payment",
    subtitle: "UPI, Credit/Debit Cards, NetBanking & EMI",
    icon: CreditCard,
  },
  {
    id: "cod",
    title: "Cash on Delivery (COD)",
    subtitle: "Pay by cash or UPI QR when your appliance arrives",
    icon: Banknote,
  },
];

export default function PaymentMethod({ value, onChange }) {
  return (
    <div className="space-y-3">
      {METHODS.map((method) => {
        const Icon = method.icon;
        const selected = value === method.id;
        return (
          <label
            key={method.id}
            className={`flex cursor-pointer items-start gap-3.5 rounded-[12px] border p-4 transition-colors ${
              selected
                ? "border-primary bg-surface-alt"
                : "border-border bg-white hover:border-accent hover:bg-surface-alt"
            }`}
          >
            <input
              type="radio"
              name="paymentMethod"
              value={method.id}
              checked={selected}
              onChange={() => onChange(method.id)}
              className="mt-1 h-4 w-4 accent-primary"
            />
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <Icon className="h-4 w-4 text-primary" aria-hidden="true" />
                <span className="text-[15px] font-semibold text-ink">{method.title}</span>
              </div>
              <p className="mt-1 text-[14px] text-muted">{method.subtitle}</p>
            </div>
          </label>
        );
      })}
      <p className="flex items-center gap-2 pt-1 text-[14px] text-muted">
        <ShieldCheck className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
        Secure payment by Razorpay. Every transaction is verified server-side.
      </p>
    </div>
  );
}
