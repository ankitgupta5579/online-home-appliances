import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Heart,
  Menu,
  Search,
  ShoppingBag,
  User,
  LogOut,
  LayoutDashboard,
  ChevronDown,
  X,
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { useCart } from "../../hooks/useCart";
import { useWishlist } from "../../hooks/useWishlist";
import { searchProducts } from "../../services/productService";
import { formatCurrency } from "../../utils/formatCurrency";

const QUICK_NAV = [
  { label: "All Appliances", to: "/products" },
  { label: "Refrigerators", to: "/products?category=Refrigerators" },
  { label: "Washing Machines", to: "/products?category=Washing+Machines" },
  { label: "Air Conditioners", to: "/products?category=Air+Conditioners" },
  { label: "Televisions", to: "/products?category=Televisions" },
  { label: "Microwaves", to: "/products?category=Microwave+Ovens" },
];

export default function Navbar({ onOpenMobileMenu }) {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { itemCount } = useCart();
  const { count: wishlistCount } = useWishlist();
  const navigate = useNavigate();

  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [showCategoryNav, setShowCategoryNav] = useState(true);

  const searchRef = useRef(null);
  const accountRef = useRef(null);
  const lastScrollYRef = useRef(0);

  useEffect(() => {
    let ticking = false;

    const updateNavOnScroll = () => {
      ticking = false;
      const currentY = Math.max(0, window.scrollY);
      setIsScrolled(currentY > 4);

      if (currentY <= 40) {
        setShowCategoryNav(true);
        lastScrollYRef.current = currentY;
        return;
      }

      const delta = currentY - lastScrollYRef.current;
      if (Math.abs(delta) >= 12) {
        setShowCategoryNav(delta < 0);
        lastScrollYRef.current = currentY;
      }
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(updateNavOnScroll);
      }
    };

    updateNavOnScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
      if (accountRef.current && !accountRef.current.contains(e.target)) {
        setShowAccountMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      return;
    }
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const res = await searchProducts(trimmed);
        if (active) {
          setSuggestions((res.items || []).slice(0, 5));
        }
      } catch {
        if (active) setSuggestions([]);
      }
    }, 220);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const trimmed = query.trim();
    setShowSuggestions(false);
    if (trimmed) {
      navigate(`/search?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate("/products");
    }
  };

  return (
    <>
      <header
        className={`sticky top-0 z-40 bg-white transition-shadow duration-200 ${
          isScrolled ? "shadow-[0_1px_12px_rgba(16,32,45,0.06)]" : ""
        }`}
      >
        <div className="relative z-20 border-b border-border bg-white">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="flex h-11 w-11 items-center justify-center rounded-[10px] text-ink transition-colors hover:bg-surface-alt lg:hidden cursor-pointer"
          >
            <Menu className="h-5 w-5" />
          </button>
          <Link
            to="/"
            aria-label="Nivaas home"
            className="inline-flex shrink-0 items-center gap-2.5 py-0.5"
          >
            <img
              src="/brand/logo-mark.svg"
              alt="Nivaas home"
              width={38}
              height={38}
              className="block h-[38px] w-[38px] shrink-0"
            />
            <span
              className="hidden font-serif text-[22px] font-bold uppercase tracking-[0.22em] leading-none text-primary select-none sm:inline"
              aria-hidden="true"
            >
              NIVAAS
            </span>
          </Link>
        </div>

        {/* Desktop Search */}
        <div ref={searchRef} className="relative hidden flex-1 max-w-md md:block">
          <form onSubmit={handleSearchSubmit} className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              id="desktop-search"
              name="search"
              type="search"
              value={query}
              onChange={(e) => {
                const next = e.target.value;
                setQuery(next);
                if (next.trim().length < 2) {
                  setSuggestions([]);
                }
                setShowSuggestions(true);
              }}
              onFocus={() => setShowSuggestions(true)}
              placeholder="Search refrigerators, washers, TVs, brands..."
              aria-label="Search appliances"
              className="h-11 w-full rounded-[10px] border border-border bg-white pl-10 pr-10 text-[15px] text-ink placeholder:text-muted focus:border-accent focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setSuggestions([]);
                }}
                aria-label="Clear search"
                className="absolute right-0.5 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded text-muted hover:text-ink cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </form>

          {showSuggestions && suggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1.5 overflow-hidden rounded-[16px] border border-border bg-white shadow-[0_6px_24px_rgba(16,32,45,0.06)] z-50">
              <ul role="listbox" aria-label="Search suggestions" className="divide-y divide-border">
                {suggestions.map((item) => (
                  <li key={item._id}>
                    <Link
                      to={`/products/${item._id}`}
                      onClick={() => setShowSuggestions(false)}
                      className="flex items-center justify-between gap-3 px-4 py-2.5 text-[15px] transition-colors hover:bg-surface-alt"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-ink">{item.name}</p>
                        <p className="text-[14px] text-muted">
                          {item.brand} · {item.category}
                        </p>
                      </div>
                      <span className="shrink-0 font-semibold text-primary tabular-nums">
                        {formatCurrency(item.price)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={handleSearchSubmit}
                className="w-full border-t border-border bg-white px-4 py-2.5 text-left text-[14px] font-semibold text-primary hover:bg-surface-alt cursor-pointer"
              >
                View all results for &ldquo;{query.trim()}&rdquo;
              </button>
            </div>
          )}
        </div>

        {/* Action Icons */}
        <div className="flex items-center gap-1 sm:gap-2">
          <Link
            to="/wishlist"
            aria-label={`Wishlist (${wishlistCount} saved)`}
            className="relative flex h-11 w-11 items-center justify-center rounded-[10px] text-ink transition-colors hover:bg-surface-alt"
          >
            <Heart className="h-5 w-5" />
            {wishlistCount > 0 && (
              <span className="absolute right-1 top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1 text-[12px] font-semibold leading-none text-white">
                {wishlistCount}
              </span>
            )}
          </Link>

          <Link
            to="/cart"
            aria-label={`Shopping cart (${itemCount} items)`}
            className="relative flex h-11 w-11 items-center justify-center rounded-[10px] text-ink transition-colors hover:bg-surface-alt"
          >
            <ShoppingBag className="h-5 w-5" />
            {itemCount > 0 && (
              <span className="absolute right-1 top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent px-1 text-[12px] font-semibold leading-none text-primary">
                {itemCount}
              </span>
            )}
          </Link>

          {isAuthenticated ? (
            <div ref={accountRef} className="relative">
              <button
                type="button"
                onClick={() => setShowAccountMenu((v) => !v)}
                aria-expanded={showAccountMenu}
                aria-label="Account menu"
                className="flex h-11 items-center gap-1.5 rounded-[10px] border border-border bg-white px-3 text-[15px] font-medium text-ink transition-colors hover:border-accent hover:bg-surface-alt cursor-pointer"
              >
                <User className="h-4 w-4 text-primary" />
                <span className="hidden max-w-[110px] truncate sm:inline">
                  {user?.name?.split(" ")[0] || "Account"}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-muted" />
              </button>

              {showAccountMenu && (
                <div className="absolute right-0 top-full mt-1.5 w-56 overflow-hidden rounded-[16px] border border-border bg-white py-1.5 shadow-[0_6px_24px_rgba(16,32,45,0.06)] z-50">
                  <div className="border-b border-border px-4 py-2.5">
                    <p className="truncate text-[15px] font-semibold text-ink">{user?.name}</p>
                    <p className="truncate text-[14px] text-muted">{user?.email}</p>
                  </div>
                  <Link
                    to="/account"
                    onClick={() => setShowAccountMenu(false)}
                    className="block px-4 py-2.5 text-[15px] text-ink hover:bg-surface-alt"
                  >
                    Account overview
                  </Link>
                  <Link
                    to="/account/orders"
                    onClick={() => setShowAccountMenu(false)}
                    className="block px-4 py-2.5 text-[15px] text-ink hover:bg-surface-alt"
                  >
                    My orders
                  </Link>
                  <Link
                    to="/account/addresses"
                    onClick={() => setShowAccountMenu(false)}
                    className="block px-4 py-2.5 text-[15px] text-ink hover:bg-surface-alt"
                  >
                    Saved addresses
                  </Link>
                  {isAdmin && (
                    <Link
                      to="/admin"
                      onClick={() => setShowAccountMenu(false)}
                      className="flex items-center gap-2 border-t border-border px-4 py-2.5 text-[15px] font-medium text-primary hover:bg-surface-alt"
                    >
                      <LayoutDashboard className="h-4 w-4" />
                      Admin dashboard
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      setShowAccountMenu(false);
                      await logout();
                      navigate("/", { replace: true });
                    }}
                    className="flex min-h-[44px] w-full items-center gap-2 border-t border-border px-4 py-2.5 text-left text-[15px] text-sale hover:bg-surface-alt cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link
              to="/login"
              aria-label="Sign in"
              className="flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-[10px] border border-transparent bg-primary px-3 text-[15px] font-medium text-white transition-all duration-200 hover:-translate-y-px hover:border-accent hover:bg-primary-deep sm:px-3.5"
            >
              <User className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Sign in</span>
            </Link>
          )}
        </div>
      </div>

      {/* Mobile Search Bar */}
      <div className="border-t border-border px-4 py-2.5 md:hidden">
        <form onSubmit={handleSearchSubmit} className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            id="mobile-search"
            name="search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search appliances or brands..."
            aria-label="Search appliances"
            className="h-11 w-full rounded-[10px] border border-border bg-white pl-9 pr-11 text-[15px] text-ink placeholder:text-muted focus:border-accent focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute right-0.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-muted hover:text-ink cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </form>
      </div>
      </div>

      {/* Desktop Category Sub-Nav: positioned outside document flow so hiding never triggers scroll-anchoring jitter */}
      <nav
        aria-label="Primary categories"
        aria-hidden={!showCategoryNav}
        className={`hidden lg:block absolute left-0 right-0 top-full z-10 h-11 border-b border-border bg-white transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none ${
          showCategoryNav
            ? "translate-y-0 opacity-100 pointer-events-auto"
            : "-translate-y-full opacity-0 pointer-events-none"
        } ${isScrolled && showCategoryNav ? "shadow-[0_4px_12px_rgba(16,32,45,0.05)]" : ""}`}
      >
        <div className="mx-auto flex h-full max-w-7xl items-center gap-6 px-6 text-[16px]">
          {QUICK_NAV.map((item) => (
            <Link
              key={item.label}
              to={item.to}
              tabIndex={showCategoryNav ? 0 : -1}
              className="whitespace-nowrap font-medium text-muted transition-colors hover:text-primary"
            >
              {item.label}
            </Link>
          ))}
        </div>
      </nav>
    </header>
    {/* Constant-height desktop spacer preserves zero layout shift under the initial sticky category sub-nav */}
    <div className="hidden h-11 bg-white lg:block" aria-hidden="true" />
    </>
  );
}
