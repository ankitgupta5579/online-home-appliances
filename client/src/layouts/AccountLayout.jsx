import { Suspense } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  MapPin,
  Package,
  User,
  LogOut,
  Heart,
} from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { AccountFallback } from "../components/common/Loader";
import BackToHomeButton from "../components/common/BackToHomeButton";

const ACCOUNT_LINKS = [
  { label: "Overview", to: "/account", icon: LayoutDashboard, end: true },
  { label: "My Orders", to: "/account/orders", icon: Package },
  { label: "My Profile", to: "/account/profile", icon: User },
  { label: "Saved Addresses", to: "/account/addresses", icon: MapPin },
  { label: "Wishlist", to: "/wishlist", icon: Heart },
];

export default function AccountLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="mx-auto max-w-7xl px-4 pt-8 pb-24 sm:px-6 sm:py-12">
      <div className="mb-4">
        <BackToHomeButton />
      </div>
      <div className="mb-8 border-b border-border pb-6">
        <p className="text-[14px] font-medium text-accent-text">
          Customer Account
        </p>
        <h1 className="mt-1 font-serif text-2xl font-semibold text-ink sm:text-3xl">
          Welcome back, {user?.name?.split(" ")[0] || "Guest"}
        </h1>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[240px_1fr] lg:gap-8">
        <aside aria-label="Account navigation" className="min-w-0">
          <nav className="flex flex-wrap gap-2 lg:flex-col">
            {ACCOUNT_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex min-h-[44px] shrink-0 items-center gap-3 rounded-[10px] border px-3.5 py-2.5 text-[15px] font-medium transition-colors ${
                      isActive
                        ? "border-primary bg-primary text-white"
                        : "border-border bg-white text-ink hover:border-accent hover:bg-surface-alt"
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate("/", { replace: true });
              }}
              className="flex min-h-[44px] shrink-0 items-center gap-3 rounded-[10px] border border-border bg-white px-3.5 py-2.5 text-[15px] font-medium text-sale transition-colors hover:bg-sale/5 cursor-pointer"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span>Sign out</span>
            </button>
          </nav>
        </aside>

        <section className="min-w-0">
          <Suspense fallback={<AccountFallback />}>
            <Outlet />
          </Suspense>
        </section>
      </div>
    </div>
  );
}
