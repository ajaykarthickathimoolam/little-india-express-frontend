"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BrandMark } from "@/components/ui/BrandMark";
import { getCart } from "@/lib/api";
import { onCartChanged, openBasket } from "@/lib/cart-events";
import { readSession } from "@/lib/session";

const links = [
  { href: "/groceries", label: "Shop", match: "/groceries" },
  { href: "/categories", label: "Categories", match: "/categories" },
  { href: "/orders", label: "Orders", match: "/orders" },
  { href: "/track", label: "Track", match: "/track" },
  { href: "/account", label: "Account", match: "/account" },
];

export function StorefrontHeader() {
  const pathname = usePathname();
  const [count, setCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function refresh() {
      if (!readSession()) {
        if (!cancelled) {
          setCount(0);
        }
        return;
      }
      try {
        const cart = await getCart();
        if (!cancelled) {
          setCount(cart.itemCount);
        }
      } catch {
        if (!cancelled) {
          setCount(0);
        }
      }
    }
    void refresh();
    return onCartChanged(() => {
      void refresh();
    });
  }, [pathname]);

  return (
    <header className="sticky top-0 z-30 border-b border-outline/60 bg-surface-card/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
        <BrandMark />
        <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
          {links.map((link) => {
            const active = Boolean(link.match && (pathname === link.match || (link.match !== "/" && pathname.startsWith(`${link.match}/`))));
            return (
              <Link
                key={link.label}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-full px-3 py-1.5 font-label text-label-lg transition ${
                  active
                    ? "bg-primary text-on-primary hover:bg-primary-hover"
                    : "text-on-surface/80 hover:bg-surface hover:text-primary"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-1">
          <Link
            href="/orders"
            aria-label="Orders"
            className={`rounded-full p-2 lg:hidden ${pathname.startsWith("/orders") ? "bg-primary text-on-primary" : "text-on-surface/80 hover:bg-surface"}`}
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              receipt_long
            </span>
          </Link>
          <Link
            href="/track"
            aria-label="Track order"
            className={`rounded-full p-2 lg:hidden ${pathname.startsWith("/track") ? "bg-primary text-on-primary" : "text-on-surface/80 hover:bg-surface"}`}
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              local_shipping
            </span>
          </Link>
          <Link
            href="/account"
            aria-label="Account"
            className={`rounded-full p-2 lg:hidden ${pathname.startsWith("/account") ? "bg-primary text-on-primary" : "text-on-surface/80 hover:bg-surface"}`}
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              person
            </span>
          </Link>
          <button type="button" onClick={() => openBasket()} className="btn-primary px-4 py-2">
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              shopping_basket
            </span>
            Basket
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-gold px-1.5 font-label text-label-sm tabular-nums text-on-gold">
              {count}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
