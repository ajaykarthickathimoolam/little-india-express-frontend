"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { BrandMark } from "@/components/ui/BrandMark";
import { canAccessAdminPath, isAdminSession, isDeliverySession } from "@/lib/admin-session";
import { clearSession, readSession, type Session } from "@/lib/session";

const groups = [
  {
    label: "Overview",
    links: [{ href: "/admin", label: "Dashboard", icon: "dashboard" }],
  },
  {
    label: "Catalog",
    links: [
      { href: "/admin/products", label: "Products", icon: "inventory_2" },
      { href: "/admin/combos", label: "Combos", icon: "package_2" },
      { href: "/admin/offers", label: "Offers", icon: "local_offer" },
      { href: "/admin/categories", label: "Categories", icon: "category" },
      { href: "/admin/import", label: "Import", icon: "upload_file" },
      { href: "/admin/inventory", label: "Inventory", icon: "warehouse" },
    ],
  },
  {
    label: "Operations",
    links: [
      { href: "/admin/orders", label: "Orders", icon: "receipt_long" },
      { href: "/admin/fulfilment", label: "Fulfilment", icon: "package_2" },
      { href: "/admin/delivery", label: "Delivery", icon: "local_shipping" },
    ],
  },
  {
    label: "Finance",
    links: [
      { href: "/admin/payments", label: "Payments", icon: "payments" },
      { href: "/admin/cod", label: "COD & Cash", icon: "account_balance_wallet" },
      { href: "/admin/reports", label: "Reports", icon: "monitoring" },
    ],
  },
  {
    label: "Access",
    links: [
      { href: "/admin/customers", label: "Customers", icon: "group" },
      { href: "/admin/staff", label: "Staff & roles", icon: "manage_accounts" },
      { href: "/admin/notifications", label: "Notifications", icon: "notifications" },
      { href: "/admin/audit", label: "Audit", icon: "policy" },
    ],
  },
];

function NavBody({
  session,
  onNavigate,
}: {
  session: Session | null;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();

  const visibleGroups = useMemo(() => {
    if (isAdminSession(session)) {
      return groups;
    }
    if (isDeliverySession(session)) {
      return [
        {
          label: "Operations",
          links: groups.flatMap((group) => group.links).filter((link) => canAccessAdminPath(session, link.href)),
        },
      ].filter((group) => group.links.length > 0);
    }
    return [];
  }, [session]);

  function onSignOut() {
    clearSession();
    onNavigate?.();
    router.replace("/admin/login");
  }

  const homeHref = isAdminSession(session) ? "/admin" : "/admin/delivery";
  const workspaceLabel = isDeliverySession(session) && !isAdminSession(session) ? "Delivery workspace" : "Admin Dashboard";

  return (
    <>
      <div className="flex flex-col gap-8">
        <div>
          <BrandMark href={homeHref} light />
          <p className="mt-3 px-1 font-label text-label-sm uppercase tracking-[0.14em] text-saffron">{workspaceLabel}</p>
        </div>
        <nav aria-label="Admin navigation" className="flex flex-col gap-5">
          {visibleGroups.map((group) => (
            <div key={group.label} className="flex flex-col gap-1">
              <span className="px-3 font-label text-label-sm uppercase tracking-[0.12em] text-white/50">{group.label}</span>
              {group.links.map((link) => {
                const active =
                  link.href === "/admin"
                    ? pathname === "/admin"
                    : pathname === link.href || pathname.startsWith(`${link.href}/`);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    onClick={onNavigate}
                    className={`flex items-center gap-2.5 rounded-md px-3 py-2 font-label text-label-md ${
                      active ? "bg-primary text-on-primary" : "text-white/85 hover:bg-white/10"
                    }`}
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      {link.icon}
                    </span>
                    {link.label}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
      </div>
      <div className="flex flex-col gap-1">
        <Link href="/" onClick={onNavigate} className="rounded-md px-3 py-2 font-label text-label-md text-white/80 hover:bg-white/10">
          ← Back to shop
        </Link>
        <button type="button" onClick={onSignOut} className="rounded-md px-3 py-2 text-left font-label text-label-md text-white/80 hover:bg-white/10">
          Logout
        </button>
      </div>
    </>
  );
}

export function AdminSidebar({ mobileOpen = false, onClose }: { mobileOpen?: boolean; onClose?: () => void }) {
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    setSession(readSession());
  }, []);

  useEffect(() => {
    if (!mobileOpen) {
      return;
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose?.();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen, onClose]);

  return (
    <>
      <aside className="hidden h-full w-64 shrink-0 flex-col justify-between overflow-y-auto bg-navy p-5 text-white lg:flex">
        <NavBody session={session} />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" className="absolute inset-0 bg-navy/50" aria-label="Close menu" onClick={onClose} />
          <aside className="absolute inset-y-0 left-0 flex w-[min(18rem,88vw)] flex-col justify-between bg-navy p-5 text-white shadow-xl">
            <NavBody session={session} onNavigate={onClose} />
          </aside>
        </div>
      )}
    </>
  );
}
