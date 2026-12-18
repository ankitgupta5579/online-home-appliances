import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Heart, MapPin, Package, User } from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { useWishlist } from "../../hooks/useWishlist";
import { getMyOrders } from "../../services/orderService";
import { getAddresses } from "../../services/userService";
import { formatCurrency } from "../../utils/formatCurrency";
import { formatDate } from "../../utils/formatDate";
import {
  formatOrderStatus,
  getOrderStatusBadgeClass,
} from "../../utils/orderStatus";
import { usePageTitle } from "../../utils/usePageTitle";
import { SkeletonBlock } from "../../components/common/Loader";
import ErrorState from "../../components/common/ErrorState";

export default function AccountDashboard() {
  usePageTitle("My Account");
  const { user } = useAuth();
  const { count: wishlistCount } = useWishlist();

  const [orders, setOrders] = useState([]);
  const [addressCount, setAddressCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadSummary = async () => {
    setLoading(true);
    setError(null);
    try {
      const [ordList, addrList] = await Promise.all([
        getMyOrders(user?.id),
        getAddresses(),
      ]);
      setOrders(ordList || []);
      setAddressCount((addrList || []).length);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Could not load account summary."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let ignore = false;
    Promise.all([getMyOrders(user?.id), getAddresses()])
      .then(([ordList, addrList]) => {
        if (ignore) return;
        setOrders(ordList || []);
        setAddressCount((addrList || []).length);
        setError(null);
      })
      .catch((err) => {
        if (!ignore) {
          setError(
            err.response?.data?.message ||
              err.message ||
              "Could not load account summary."
          );
        }
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [user?.id]);

  if (error) {
    return <ErrorState message={error} onRetry={loadSummary} />;
  }

  return (
    <div className="space-y-8">
      {/* Quick Stats */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Link
          to="/account/orders"
          className="rounded-[16px] border border-border bg-white p-5 shadow-[0_6px_24px_rgba(16,32,45,0.06)] transition-all hover:border-accent hover:shadow-sm"
        >
          <div className="flex items-center justify-between text-muted">
            <span className="text-[14px] font-medium">
              Orders placed
            </span>
            <Package className="h-4 w-4 text-primary" />
          </div>
          <p className="mt-2 font-serif text-2xl font-semibold text-ink">
            {loading ? "—" : orders.length}
          </p>
        </Link>

        <Link
          to="/account/addresses"
          className="rounded-[16px] border border-border bg-white p-5 shadow-[0_6px_24px_rgba(16,32,45,0.06)] transition-all hover:border-accent hover:shadow-sm"
        >
          <div className="flex items-center justify-between text-muted">
            <span className="text-[14px] font-medium">
              Saved addresses
            </span>
            <MapPin className="h-4 w-4 text-primary" />
          </div>
          <p className="mt-2 font-serif text-2xl font-semibold text-ink">
            {loading ? "—" : addressCount}
          </p>
        </Link>

        <Link
          to="/wishlist"
          className="rounded-[16px] border border-border bg-white p-5 shadow-[0_6px_24px_rgba(16,32,45,0.06)] transition-all hover:border-accent hover:shadow-sm"
        >
          <div className="flex items-center justify-between text-muted">
            <span className="text-[14px] font-medium">
              Wishlist items
            </span>
            <Heart className="h-4 w-4 text-accent-text" />
          </div>
          <p className="mt-2 font-serif text-2xl font-semibold text-ink">
            {wishlistCount}
          </p>
        </Link>
      </div>

      {/* Profile Snippet */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[16px] border border-border bg-white p-6 shadow-[0_6px_24px_rgba(16,32,45,0.06)]">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-full border border-border bg-surface-alt text-primary">
            <User className="h-5 w-5" />
          </div>
          <div>
            <p className="text-base font-semibold text-ink">{user?.name}</p>
            <p className="text-[15px] text-muted">
              {user?.email} {user?.phone ? `· ${user.phone}` : ""}
            </p>
          </div>
        </div>
        <Link
          to="/account/profile"
          className="inline-flex items-center gap-1.5 text-[15px] font-medium text-primary hover:underline"
        >
          Edit profile
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {/* Recent Orders */}
      <div className="rounded-[16px] border border-border bg-white p-6 shadow-[0_6px_24px_rgba(16,32,45,0.06)]">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-serif text-xl font-semibold text-ink">
            Recent Orders
          </h2>
          <Link
            to="/account/orders"
            className="text-[15px] font-medium text-primary hover:underline"
          >
            View all
          </Link>
        </div>

        {loading ? (
          <div className="space-y-3">
            <SkeletonBlock className="h-16 w-full" />
            <SkeletonBlock className="h-16 w-full" />
          </div>
        ) : orders.length === 0 ? (
          <p className="text-[15px] text-muted">You haven&apos;t placed any orders yet.</p>
        ) : (
          <div className="divide-y divide-border">
            {orders.slice(0, 3).map((ord) => (
              <Link
                key={ord._id}
                to={`/account/orders/${ord._id}`}
                className="flex flex-wrap items-center justify-between gap-4 py-3.5 transition-colors hover:bg-surface-alt"
              >
                <div>
                  <p className="text-[15px] font-semibold text-ink">{ord.orderNumber}</p>
                  <p className="text-[14px] text-muted">
                    {formatDate(ord.createdAt)} · {ord.items?.length || 1} item(s)
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <span
                    className={`rounded-[6px] px-2.5 py-1 text-[14px] font-medium ${getOrderStatusBadgeClass(
                      ord.orderStatus
                    )}`}
                  >
                    {formatOrderStatus(ord.orderStatus)}
                  </span>
                  <span className="text-[15px] font-semibold text-ink tabular-nums">
                    {formatCurrency(ord.totalAmount)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
