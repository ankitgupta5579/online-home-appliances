import { useEffect } from "react";
import { NavLink, Link } from "react-router-dom";
import {
  BarChart3,
  LayoutDashboard,
  MessageSquare,
  Package,
  ShoppingCart,
  Store,
  Ticket,
  Users,
  X,
} from "lucide-react";
import Logo from "../common/Logo";

const ADMIN_NAV = [
  { label: "Dashboard", to: "/admin", icon: LayoutDashboard, end: true },
  { label: "Products", to: "/admin/products", icon: Package },
  { label: "Orders", to: "/admin/orders", icon: ShoppingCart },
  { label: "Customers", to: "/admin/customers", icon: Users },
  { label: "Reviews", to: "/admin/reviews", icon: MessageSquare },
  { label: "Coupons", to: "/admin/coupons", icon: Ticket },
  { label: "Analytics", to: "/admin/analytics", icon: BarChart3 },
];

export default function AdminSidebar({ collapsed, mobileOpen, onCloseMobile }) {
  useEffect(() => {
    if (!mobileOpen) return;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e) => {
      if (e.key === "Escape") onCloseMobile?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen, onCloseMobile]);

  const navContent = (isMobile = false) => (
    <div className="flex h-full flex-col bg-primary text-bone">
      <div className="flex h-16 items-center justify-between border-b border-primary-hover px-4">
        <Link to="/admin" onClick={onCloseMobile} className="truncate">
          {collapsed && !isMobile ? (
            <img
              src="/brand/logo-mark.svg"
              alt="Nivaas Admin"
              width={32}
              height={32}
              className="block h-8 w-8 shrink-0"
            />
          ) : (
            <div className="flex items-center gap-2">
              <Logo tone="light" size="compact" />
              <span className="rounded bg-primary-hover px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-bone">
                Admin
              </span>
            </div>
          )}
        </Link>
        {isMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close admin sidebar"
            className="flex h-9 w-9 items-center justify-center rounded-[8px] text-bone hover:bg-primary-hover cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <nav aria-label="Admin navigation" className="flex-1 space-y-1 overflow-y-auto p-3">
        {ADMIN_NAV.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onCloseMobile}
              title={collapsed && !isMobile ? item.label : undefined}
              className={({ isActive }) =>
                `flex min-h-[44px] items-center gap-3 rounded-[8px] px-3 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-surface text-primary"
                    : "text-bone/85 hover:bg-primary-hover hover:text-surface"
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-primary-hover p-3">
        <Link
          to="/"
          onClick={onCloseMobile}
          className="flex min-h-[44px] items-center gap-3 rounded-[8px] px-3 text-sm font-medium text-bone/85 transition-colors hover:bg-primary-hover hover:text-surface"
        >
          <Store className="h-4 w-4 shrink-0" />
          {(!collapsed || isMobile) && <span>Back to storefront</span>}
        </Link>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-bone transition-all duration-200 lg:block ${
          collapsed ? "w-[72px]" : "w-64"
        }`}
      >
        {navContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Admin navigation menu"
          className="fixed inset-0 z-50 flex bg-primary/45 backdrop-blur-[2px] lg:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseMobile();
          }}
        >
          <aside className="h-full w-64 shadow-lg">{navContent(true)}</aside>
        </div>
      )}
    </>
  );
}
