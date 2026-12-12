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

function isActive(pathname: string, match: string | null) {
  return Boolean(match && (pathname === match || (match !== "/" && pathname.startsWith(`${match}/`))));
}

export function StorefrontHeader() {
  const pathname = usePathname();
  const [count, setCount] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) {
      return;
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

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
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:gap-4 sm:px-8 sm:py-3">
        <div className="min-w-0 shrink">
          <BrandMark compact />
        </div>
        <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
          {links.map((link) => {
            const active = isActive(pathname, link.match);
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
        <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
          <button
            type="button"
            className="rounded-full p-2 text-on-surface/80 hover:bg-surface lg:hidden"
            aria-expanded={menuOpen}
            aria-controls="mobile-storefront-nav"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              {menuOpen ? "close" : "menu"}
            </span>
          </button>
          <button
            type="button"
            onClick={() => openBasket()}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-primary px-2.5 py-2 font-label text-label-lg text-on-primary transition hover:bg-primary-hover sm:px-4"
            aria-label={`Basket, ${count} items`}
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              shopping_basket
            </span>
            <span className="hidden sm:inline">Basket</span>
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-gold px-1.5 font-label text-label-sm tabular-nums text-on-gold">
              {count}
            </span>
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="border-t border-outline/70 bg-surface-card lg:hidden">
          <nav id="mobile-storefront-nav" aria-label="Mobile navigation" className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-3 sm:px-8">
            {links.map((link) => {
              const active = isActive(pathname, link.match);
              return (
                <Link
                  key={link.label}
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-xl px-3 py-3 font-label text-label-lg ${
                    active ? "bg-primary text-on-primary" : "text-on-surface hover:bg-surface"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>
      )}
    </header>
  );
}
