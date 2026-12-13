import { useEffect } from "react";
import { useLocation } from "react-router-dom";

/**
 * Reset window scroll to top cleanly on route, search-query, or pagination changes
 * across storefront, account, auth, and admin routes.
 */
export default function ScrollToTop() {
  const { pathname, search, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: "smooth" });
        return;
      }
    }

    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname, search, hash]);

  return null;
}
