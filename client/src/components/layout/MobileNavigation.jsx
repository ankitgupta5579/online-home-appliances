import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Grid,
  Home,
  ShoppingBag,
  User,
  X,
  ChevronRight,
  Heart,
  LayoutDashboard,
} from "lucide-react";
import Logo from "../common/Logo";
import { getCategories } from "../../services/productService";
import { useCart } from "../../hooks/useCart";
import { useAuth } from "../../hooks/useAuth";

export default function MobileNavigation({ isDrawerOpen, onCloseDrawer }) {
  const { pathname } = useLocation();
  const { itemCount } = useCart();
  const { isAuthenticated, isAdmin } = useAuth();
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    let ignore = false;
    getCategories()
      .then((list) => {
        if (!ignore && Array.isArray(list)) setCategories(list);
      })
      .catch(() => {});
    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    if (!isDrawerOpen) return;
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "Escape") onCloseDrawer();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [isDrawerOpen, onCloseDrawer]);

  const bottomTabs = [
    { label: "Home", to: "/", icon: Home },
    { label: "Appliances", to: "/products", icon: Grid },
    { label: "Cart", to: "/cart", icon: ShoppingBag, badge: itemCount },
    { label: isAuthenticated ? "Account" : "Sign in", to: isAuthenticated ? "/account" : "/login", icon: User },
  ];

  return (
    <>
      {/* Slide-in Drawer Menu */}
      {isDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation menu"
          className="fixed inset-0 z-50 flex bg-primary/45 backdrop-blur-[2px] lg:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseDrawer();
          }}
        >
          <aside
            aria-label="Mobile navigation menu"
            className="flex h-full w-80 max-w-[85vw] flex-col border-r border-border bg-white shadow-lg"
          >
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <Logo size="compact" />
              <button
                type="button"
                onClick={onCloseDrawer}
                aria-label="Close navigation menu"
                className="flex h-11 w-11 items-center justify-center rounded-[8px] text-muted hover:bg-surface-alt hover:text-ink cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6">
              <div>
                <p className="px-2 text-[14px] font-semibold text-muted">
                  Shop by category
                </p>
                <ul className="mt-2 space-y-1">
                  <li>
                    <Link
                      to="/products"
                      onClick={onCloseDrawer}
                      className="flex min-h-[44px] items-center justify-between rounded-[8px] px-3 text-sm font-medium text-ink hover:bg-surface-alt"
                    >
                      <span>All Appliances</span>
                      <ChevronRight className="h-4 w-4 text-muted" />
                    </Link>
                  </li>
                  {categories.map((cat) => (
                    <li key={cat._id}>
                      <Link
                        to={`/products?category=${encodeURIComponent(cat.name)}`}
                        onClick={onCloseDrawer}
                        className="flex min-h-[44px] items-center justify-between rounded-[8px] px-3 text-sm text-ink hover:bg-surface-alt"
                      >
                        <span>{cat.name}</span>
                        <ChevronRight className="h-4 w-4 text-muted" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="border-t border-border pt-4">
                <p className="px-2 text-[14px] font-semibold text-muted">
                  Your space
                </p>
                <ul className="mt-2 space-y-1">
                  <li>
                    <Link
                      to="/cart"
                      onClick={onCloseDrawer}
                      className="flex min-h-[44px] items-center justify-between rounded-[8px] px-3 text-[15px] text-ink hover:bg-surface-alt"
                    >
                      <span className="flex items-center gap-3">
                        <ShoppingBag className="h-4 w-4 text-muted" />
                        Shopping Cart
                      </span>
                      {itemCount > 0 && (
                        <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-accent px-1.5 text-[12px] font-semibold text-primary">
                          {itemCount}
                        </span>
                      )}
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/wishlist"
                      onClick={onCloseDrawer}
                      className="flex min-h-[44px] items-center gap-3 rounded-[8px] px-3 text-[15px] text-ink hover:bg-surface-alt"
                    >
                      <Heart className="h-4 w-4 text-muted" />
                      Wishlist
                    </Link>
                  </li>
                  <li>
                    <Link
                      to={isAuthenticated ? "/account/orders" : "/login"}
                      onClick={onCloseDrawer}
                      className="flex min-h-[44px] items-center gap-3 rounded-[8px] px-3 text-[15px] text-ink hover:bg-surface-alt"
                    >
                      <User className="h-4 w-4 text-muted" />
                      {isAuthenticated ? "My Account & Orders" : "Sign in / Register"}
                    </Link>
                  </li>
                  {isAdmin && (
                    <li>
                      <Link
                        to="/admin"
                        onClick={onCloseDrawer}
                        className="flex min-h-[44px] items-center gap-3 rounded-[8px] px-3 text-[15px] font-medium text-primary hover:bg-surface-alt"
                      >
                        <LayoutDashboard className="h-4 w-4" />
                        Admin Dashboard
                      </Link>
                    </li>
                  )}
                </ul>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <div className="grid grid-cols-4">
          {bottomTabs.map((tab) => {
            const Icon = tab.icon;
            const active =
              tab.to === "/" ? pathname === "/" : pathname.startsWith(tab.to);
            return (
              <Link
                key={tab.label}
                to={tab.to}
                className={`relative flex min-h-[58px] flex-col items-center justify-center gap-0.5 py-1 text-[13px] font-medium transition-colors ${
                  active ? "text-primary font-semibold" : "text-muted hover:text-ink"
                }`}
              >
                <div className="relative flex h-6 w-6 items-center justify-center">
                  <Icon className="h-5 w-5" />
                  {tab.badge > 0 && (
                    <span className="absolute -right-2.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent px-1 text-[11px] font-semibold leading-none text-primary">
                      {tab.badge}
                    </span>
                  )}
                </div>
                <span>{tab.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
