import { useState } from "react";
import { Outlet } from "react-router-dom";
import AnnouncementBar from "../components/layout/AnnouncementBar";
import Navbar from "../components/layout/Navbar";
import MobileNavigation from "../components/layout/MobileNavigation";
import Footer from "../components/layout/Footer";
import AIChatWidget from "../components/assistant/AIChatWidget";

export default function MainLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-bg text-ink">
      <AnnouncementBar />
      <Navbar onOpenMobileMenu={() => setMobileMenuOpen(true)} />
      <main className="flex-1 pb-20 lg:pb-0">
        <Outlet />
      </main>
      <Footer />
      <MobileNavigation
        isDrawerOpen={mobileMenuOpen}
        onCloseDrawer={() => setMobileMenuOpen(false)}
      />
      <AIChatWidget />
    </div>
  );
}
