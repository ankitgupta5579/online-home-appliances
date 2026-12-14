import { Link, useLocation } from "react-router-dom";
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
  "inline-block py-0.5 text-[15px] text-white/90 no-underline decoration-accent underline-offset-4 transition-colors duration-200 hover:text-accent hover:underline focus-visible:text-accent focus-visible:underline";

export default function Footer() {
  const currentYear = new Date().getFullYear();
  const { pathname } = useLocation();
  const isProductDetailPage = pathname.startsWith("/products/");
  const hasContactInfo = Boolean(brand.supportEmail || brand.phone);

  return (
    <footer className="border-t border-accent/25 bg-primary-deep text-white/90">
      <div
        className={`mx-auto max-w-7xl px-4 pt-12 sm:px-6 sm:pt-14 lg:pt-20 lg:pb-28 ${
          isProductDetailPage
            ? "pb-[calc(11.5rem+env(safe-area-inset-bottom))]"
            : "pb-[calc(7.5rem+env(safe-area-inset-bottom))]"
        }`}
      >
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand Column */}
          <div className="space-y-4">
            <Link
              to="/"
              aria-label="Nivaas home"
              className="inline-flex items-center gap-3 py-0.5"
            >
              <img
                src="/brand/logo-mark.svg"
                alt=""
                width={40}
                height={40}
                className="block h-10 w-10 shrink-0"
                aria-hidden="true"
              />
              <span className="font-serif text-[22px] font-bold uppercase tracking-[0.22em] leading-none text-white select-none">
                NIVAAS
              </span>
            </Link>
            <p className="max-w-xs text-[15px] leading-relaxed text-white/90">
              {brand.tagline} Curated appliances for Indian homes with clear pricing, GST invoicing, and brand installation.
            </p>
            {hasContactInfo && (
              <div className="flex flex-col items-start gap-2 pt-1 text-[15px] text-white/90">
                {brand.supportEmail && (
                  <a href={`mailto:${brand.supportEmail}`} className={linkClass}>
                    <span className="inline-flex items-center gap-2">
                      <Mail className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                      {brand.supportEmail}
                    </span>
                  </a>
                )}
                {brand.phone && (
                  <a
                    href={`tel:${brand.phone.replace(/\s+/g, "")}`}
                    className={linkClass}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Phone className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                      {brand.phone}
                    </span>
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Shop */}
          <div>
            <h3 className="font-serif text-[24px] font-semibold text-accent">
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
            <h3 className="font-serif text-[24px] font-semibold text-accent">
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
            <h3 className="font-serif text-[24px] font-semibold text-accent">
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

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-accent/25 pt-8 text-[15px] text-white/90 sm:flex-row sm:items-center">
          <p>© {currentYear} {brand.name}. All rights reserved.</p>
          <p className="inline-flex items-center gap-2 text-white/90">
            <ShieldCheck className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            <span>Accepted payments: Razorpay (UPI, Cards, NetBanking) &amp; Cash on Delivery</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
