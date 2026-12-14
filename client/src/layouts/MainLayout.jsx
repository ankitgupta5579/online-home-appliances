import { Suspense, lazy, useState } from "react";
import { Outlet } from "react-router-dom";
import Navbar from "../components/layout/Navbar";
import MobileNavigation from "../components/layout/MobileNavigation";
import Footer from "../components/layout/Footer";
import MiniCartDrawer from "../components/cart/MiniCartDrawer";
import { PageFallback } from "../components/common/Loader";

const AIChatWidget = lazy(() =>
  import("../components/assistant/AIChatWidget")
);

export default function MainLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-bg text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-[10px] focus:border focus:border-accent focus:bg-primary focus:px-4 focus:py-2.5 focus:text-sm focus:font-medium focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>
      <Navbar onOpenMobileMenu={() => setMobileMenuOpen(true)} />
      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        <Suspense fallback={<PageFallback />}>
          <Outlet />
        </Suspense>
      </main>
      <Footer />
      <MobileNavigation
        isDrawerOpen={mobileMenuOpen}
        onCloseDrawer={() => setMobileMenuOpen(false)}
      />
      <MiniCartDrawer />
      <Suspense fallback={null}>
        <AIChatWidget />
      </Suspense>
    </div>
  );
}
