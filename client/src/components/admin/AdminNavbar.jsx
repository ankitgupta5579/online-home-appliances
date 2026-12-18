import { LogOut, Menu, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";

export default function AdminNavbar({
  collapsed,
  onToggleCollapse,
  onOpenMobileSidebar,
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-bone bg-surface px-4 sm:px-6">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          aria-label="Open admin menu"
          className="flex h-10 w-10 items-center justify-center rounded-[8px] text-ink hover:bg-bone/40 lg:hidden cursor-pointer"
        >
          <Menu className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="hidden h-10 w-10 items-center justify-center rounded-[8px] text-ink hover:bg-bone/40 lg:flex cursor-pointer"
        >
          {collapsed ? (
            <PanelLeftOpen className="h-5 w-5" />
          ) : (
            <PanelLeftClose className="h-5 w-5" />
          )}
        </button>

        <span className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
          Store Operations
        </span>
      </div>

      <div className="flex items-center gap-3">
        <div className="hidden text-right sm:block">
          <p className="text-sm font-semibold text-ink">{user?.name}</p>
          <p className="text-[11px] text-muted">{user?.email}</p>
        </div>
        <button
          type="button"
          onClick={async () => {
            navigate("/login", { replace: true, state: null });
            await logout();
          }}
          className="flex h-11 min-h-[44px] items-center gap-2 rounded-[8px] border border-bone px-3 text-xs font-medium text-sale transition-colors hover:bg-sale/5 cursor-pointer"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign out</span>
        </button>
      </div>
    </header>
  );
}
