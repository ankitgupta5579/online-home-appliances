import { Link } from "react-router-dom";
import { Mail, Phone, ShieldCheck } from "lucide-react";
import { brand } from "../../config/brand";

const SHOP_LINKS = [
  { label: "All Appliances", to: "/products" },
  { label: "Refrigerators", to: "/products?category=Refrigerators" },
  { label: "Washing Machines", to: "/products?category=Washing+Machines" },
  { label: "Air Conditioners", to: "/products?category=Air+Conditioners" },
  { label: "Televisions", to: "/products?category=Televisions" },
  { label: "Kitchen Appliances", to: "/products?category=Kitchen+Appliances" },
];

const SUPPORT_LINKS = [
  { label: "Track Orders", to: "/account/orders" },
  { label: "My Account", to: "/account" },
  { label: "Saved Addresses", to: "/account/addresses" },
  { label: "Saved Wishlist", to: "/wishlist" },
  { label: "Shopping Cart", to: "/cart" },
  { label: "Sign in / Register", to: "/login" },
];

/* TODO: Add dedicated /policies/returns, /policies/privacy, and /policies/terms routes once legal copy is finalized. */
const POLICY_LINKS = [
  { label: "Delivery & Installation", to: "/cart" },
  { label: "Official GST Warranty", to: "/products" },
  { label: "Secure Payments (Razorpay)", to: "/checkout" },
  { label: "Email Preferences", to: "/newsletter/unsubscribe" },
];

const linkClass =
  "inline-block py-0.5 text-[15px] text-white underline decoration-gold/55 underline-offset-4 transition-colors duration-200 hover:text-gold-light hover:decoration-gold-light";

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-gold/25 bg-navy-deep text-white">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:py-20">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand Column */}
          <div className="space-y-4">
            <Link to="/" aria-label="Nivaas home" className="inline-block">
              <img
                src="/brand/logo-horizontal-dark.svg"
                alt="Nivaas"
                width={209}
                height={56}
                className="block h-14 w-auto"
              />
            </Link>
            <p className="max-w-xs text-[15px] leading-relaxed text-white">
              {brand.tagline} Curated appliances for Indian homes with clear pricing, GST invoicing, and brand installation.
            </p>
            <div className="space-y-2.5 pt-1 text-[15px] text-white">
              <a href={`mailto:${brand.supportEmail}`} className={linkClass}>
                <span className="inline-flex items-center gap-2">
                  <Mail className="h-4 w-4 shrink-0 text-gold-light" aria-hidden="true" />
                  {brand.supportEmail}
                </span>
              </a>
              <br />
              <a
                href={`tel:${brand.phone.replace(/\s+/g, "")}`}
                className={linkClass}
              >
                <span className="inline-flex items-center gap-2">
                  <Phone className="h-4 w-4 shrink-0 text-gold-light" aria-hidden="true" />
                  {brand.phone}
                </span>
              </a>
            </div>
          </div>

          {/* Shop */}
          <div>
            <h3 className="font-serif text-[22px] font-semibold text-gold-light">
              Shop
            </h3>
            <ul className="mt-4 space-y-2.5">
              {SHOP_LINKS.map((item) => (
                <li key={item.label}>
                  <Link to={item.to} className={linkClass}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Support */}
          <div>
            <h3 className="font-serif text-[22px] font-semibold text-gold-light">
              Support
            </h3>
            <ul className="mt-4 space-y-2.5">
              {SUPPORT_LINKS.map((item) => (
                <li key={item.label}>
                  <Link to={item.to} className={linkClass}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Policies */}
          <div>
            <h3 className="font-serif text-[22px] font-semibold text-gold-light">
              Policies
            </h3>
            <ul className="mt-4 space-y-2.5">
              {POLICY_LINKS.map((item) => (
                <li key={item.label}>
                  <Link to={item.to} className={linkClass}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-gold/25 pt-8 text-[15px] text-white sm:flex-row sm:items-center">
          <p>© {currentYear} {brand.name}. All rights reserved.</p>
          <p className="inline-flex items-center gap-2 text-white">
            <ShieldCheck className="h-4 w-4 shrink-0 text-gold-light" aria-hidden="true" />
            <span>Accepted payments: Razorpay (UPI, Cards, NetBanking) &amp; Cash on Delivery</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
