"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { AdminSidebar } from "@/components/layout/AdminSidebar";
import {
  adminHomeFor,
  canAccessAdminPath,
  canAccessAdminWorkspace,
  isAdminSession,
} from "@/lib/admin-session";
import { readSession } from "@/lib/session";

export function AdminChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [allowed, setAllowed] = useState(false);

  const isLogin = pathname === "/admin/login";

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
    return <div className="admin-shell">{children}</div>;
  }

  if (!allowed) {
    return (
      <div className="admin-shell flex min-h-screen items-center justify-center bg-surface">
        <p className="font-body text-body-md text-on-surface">Opening workspace…</p>
      </div>
    );
  }

  const session = readSession();
  const homeHref = adminHomeFor(session);
  const mobileSecondary = isAdminSession(session)
    ? { href: "/admin/products", label: "Products" }
    : { href: "/admin/delivery", label: "Delivery" };

  return (
    <div className="admin-shell flex min-h-screen bg-surface">
      <AdminSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center justify-between border-b border-outline/70 bg-surface-card px-5 py-3 lg:hidden">
          <Link href={homeHref} className="font-headline text-title-md text-primary">
            Little India Express
          </Link>
          <Link href={mobileSecondary.href} className="font-label text-label-md text-primary">
            {mobileSecondary.label}
          </Link>
        </div>
        <main className="flex-1 px-5 py-8 sm:px-8 lg:px-10">{children}</main>
      </div>
    </div>
  );
}
