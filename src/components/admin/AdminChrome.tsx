"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AdminSidebar } from "@/components/layout/AdminSidebar";
import {
  adminHomeFor,
  canAccessAdminPath,
  canAccessAdminWorkspace,
} from "@/lib/admin-session";
import { BrandMark } from "@/components/ui/BrandMark";
import { RouteLoadingBar } from "@/components/ui/RouteLoadingBar";
import { readSession } from "@/lib/session";
import { AdminPageSkeleton } from "@/components/ui/Skeleton";

export function AdminChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [allowed, setAllowed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  const isLogin = pathname === "/admin/login";

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (isLogin) {
      return;
    }
    const session = readSession();
    if (!canAccessAdminWorkspace(session)) {
      setAllowed(false);
      const next = pathname ? `?next=${encodeURIComponent(pathname)}` : "";
      window.location.replace(`/admin/login${next}`);
      return;
    }
    if (!canAccessAdminPath(session, pathname)) {
      setAllowed(false);
      window.location.replace(adminHomeFor(session));
      return;
    }
    setAllowed(true);
  }, [isLogin, pathname]);

  if (isLogin) {
    return (
      <div className="admin-shell">
        <RouteLoadingBar />
        {children}
      </div>
    );
  }

  if (!allowed) {
    return (
      <div className="admin-shell india-page-wash min-h-screen px-4 py-8 sm:px-8">
        <AdminPageSkeleton />
      </div>
    );
  }

  const session = readSession();
  const homeHref = adminHomeFor(session);

  return (
    <div className="admin-shell india-page-wash flex h-dvh max-h-dvh overflow-hidden">
      <AdminSidebar mobileOpen={menuOpen} onClose={closeMenu} />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <RouteLoadingBar />
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-outline bg-white px-4 py-3 lg:hidden">
          <BrandMark href={homeHref} compact />
          <button
            type="button"
            className="rounded-full p-2 text-navy hover:bg-surface"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              {menuOpen ? "close" : "menu"}
            </span>
          </button>
        </div>
        <main className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-4 py-6 sm:px-8 sm:py-8 lg:px-10">
          {children}
        </main>
      </div>
    </div>
  );
}
