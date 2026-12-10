"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useState, useEffect } from "react";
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
      { href: "/admin/notifications", label: "Notifications", icon: "mail" },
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
      { href: "/admin/staff", label: "Staff & roles", icon: "badge" },
      { href: "/admin/audit", label: "Audit", icon: "history" },
    ],
  },
];

export function AdminSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    setSession(readSession());
  }, []);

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
    router.replace("/admin/login");
  }

  const homeHref = isAdminSession(session) ? "/admin" : "/admin/delivery";
  const workspaceLabel = isDeliverySession(session) && !isAdminSession(session) ? "Delivery workspace" : "Owner workspace";

  return (
    <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-outline/70 bg-surface-card p-5 lg:flex">
      <div className="flex flex-col gap-8">
        <div>
          <BrandMark href={homeHref} />
          <p className="mt-2 px-1 font-label text-label-sm uppercase tracking-[0.14em] text-gold">{workspaceLabel}</p>
        </div>
        <nav aria-label="Admin navigation" className="flex flex-col gap-5">
          {visibleGroups.map((group) => (
            <div key={group.label} className="flex flex-col gap-1">
              <span className="px-3 font-label text-label-sm uppercase tracking-[0.12em] text-muted">{group.label}</span>
              {group.links.map((link) => {
                const active = pathname === link.href;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-2.5 rounded-xl px-3 py-2 font-label text-label-md ${
                      active ? "bg-primary text-on-primary" : "text-on-surface/80 hover:bg-surface"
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
        <Link href="/" className="rounded-xl px-3 py-2 font-label text-label-md text-primary hover:bg-surface">
          ← Back to shop
        </Link>
        <button type="button" onClick={onSignOut} className="rounded-xl px-3 py-2 text-left font-label text-label-md text-on-surface hover:bg-surface">
          Sign out
        </button>
      </div>
    </aside>
  );
}
