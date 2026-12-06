import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import ErrorState from "../components/common/ErrorState";
import { SkeletonBlock } from "../components/common/Loader";

/**
 * NOTE: Frontend route guards are only a UI safeguard.
 * The backend MUST verify the JWT and admin role permissions on every admin API endpoint.
 */
export default function AdminRoute({ children }) {
  const { isAuthenticated, isAdmin, isInitializing } = useAuth();
  const location = useLocation();

  if (isInitializing) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 space-y-4">
        <SkeletonBlock className="h-8 w-64" />
        <SkeletonBlock className="h-64 w-full" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname + location.search }}
      />
    );
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <ErrorState
          variant="unauthorized"
          title="Administrator access required"
          message="This area is restricted to store operators. Sign in with an administrator account or return to the storefront."
        />
      </div>
    );
  }

  return children || <Outlet />;
}
