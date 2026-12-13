import { Link } from "react-router-dom";
import { brand } from "../../config/brand";
import { Mail, Phone } from "lucide-react";

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-primary text-bone border-t border-primary-hover">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-16">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand Column */}
          <div className="space-y-4">
            <Link to="/" aria-label={brand.name} className="inline-block">
              <img
                src="/brand/logo-horizontal-dark.svg"
                alt="Nivaas"
                width={209}
                height={56}
                className="block h-14 w-auto"
              />
            </Link>
            <p className="text-xs uppercase tracking-[0.14em] text-bone/70">
              {brand.descriptor}
            </p>
            <p className="max-w-xs text-sm leading-relaxed text-bone/85">
              {brand.tagline} Curated engineering for Indian homes with transparent pricing and authorised installation.
            </p>
            <div className="space-y-2 pt-1 text-sm text-bone/85">
              <a
                href={`mailto:${brand.supportEmail}`}
                className="flex items-center gap-2 hover:text-surface"
              >
                <Mail className="h-4 w-4 text-accent" />
                {brand.supportEmail}
              </a>
              <a
                href={`tel:${brand.phone.replace(/\s+/g, "")}`}
                className="flex items-center gap-2 hover:text-surface"
              >
                <Phone className="h-4 w-4 text-accent" />
                {brand.phone}
              </a>
            </div>
          </div>

          {/* Categories */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-bone/70">
              Appliances
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-bone/85">
              <li>
                <Link to="/products?category=Refrigerators" className="hover:text-surface">
                  Refrigerators
                </Link>
              </li>
              <li>
                <Link to="/products?category=Washing+Machines" className="hover:text-surface">
                  Washing Machines
                </Link>
              </li>
              <li>
                <Link to="/products?category=Air+Conditioners" className="hover:text-surface">
                  Air Conditioners
                </Link>
              </li>
              <li>
                <Link to="/products?category=Televisions" className="hover:text-surface">
                  Televisions
                </Link>
              </li>
              <li>
                <Link to="/products?category=Dishwashers" className="hover:text-surface">
                  Dishwashers
                </Link>
              </li>
            </ul>
          </div>

          {/* Kitchen & Small */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-bone/70">
              Kitchen & Home Care
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-bone/85">
              <li>
                <Link to="/products?category=Kitchen+Appliances" className="hover:text-surface">
                  Kitchen Appliances
                </Link>
              </li>
              <li>
                <Link to="/products?category=Microwave+Ovens" className="hover:text-surface">
                  Microwave Ovens
                </Link>
              </li>
              <li>
                <Link to="/products?category=Water+Purifiers" className="hover:text-surface">
                  Water Purifiers
                </Link>
              </li>
              <li>
                <Link to="/products?category=Small+Home+Appliances" className="hover:text-surface">
                  Small Home Appliances
                </Link>
              </li>
            </ul>
          </div>

          {/* Account & Care */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-bone/70">
              Customer Care
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-bone/85">
              <li>
                <Link to="/account/orders" className="hover:text-surface">
                  Track Orders
                </Link>
              </li>
              <li>
                <Link to="/wishlist" className="hover:text-surface">
                  Saved Wishlist
                </Link>
              </li>
              <li>
                <Link to="/cart" className="hover:text-surface">
                  Shopping Cart
                </Link>
              </li>
              <li>
                <Link to="/account" className="hover:text-surface">
                  My Account
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-surface">
                  Sign in / Register
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-bone/20 pt-8 text-xs text-bone/75 sm:flex-row sm:items-center">
          <p>
            © {currentYear} {brand.name}. All rights reserved.
          </p>
          <p>Official GST invoice · Brand-authorised warranty · Pan-India delivery</p>
        </div>
      </div>
    </footer>
  );
}
