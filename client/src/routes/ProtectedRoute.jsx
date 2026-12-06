import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { SkeletonBlock } from "../components/common/Loader";

/**
 * NOTE: Frontend route guards are only a UI safeguard.
 * The backend MUST verify the JWT and user permissions on every protected API endpoint.
 */
export default function ProtectedRoute({ children }) {
  const { isAuthenticated, isInitializing } = useAuth();
  const location = useLocation();

  if (isInitializing) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 space-y-4">
        <SkeletonBlock className="h-8 w-64" />
        <SkeletonBlock className="h-48 w-full" />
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

  return children || <Outlet />;
}
