"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useEffect, useRef, useState } from "react";
import { BrandMark } from "@/components/ui/BrandMark";
import { RouteLoadingBar } from "@/components/ui/RouteLoadingBar";
import { getCart, listCategories, type Category } from "@/lib/api";
import { onCartChanged, openBasket } from "@/lib/cart-events";
import { readSession } from "@/lib/session";

const links = [
  { href: "/", label: "Home", match: "/" },
  { href: "/categories", label: "Categories", match: "/categories" },
  { href: "/offers", label: "Offers", match: "/offers" },
  { href: "/about", label: "About Us", match: "/about" },
  { href: "/contact", label: "Contact", match: "/contact" },
];

function isActive(pathname: string, match: string) {
  if (match === "/") {
    return pathname === "/";
  }
  return pathname === match || pathname.startsWith(`${match}/`);
}

function cataloguePath(pathname: string) {
  return pathname === "/offers" || pathname.startsWith("/offers/") ? "/offers" : "/groceries";
}

function catalogueHref(pathname: string, searchParams: URLSearchParams, next: { q?: string; category?: string }) {
  const params = new URLSearchParams();
  const q = next.q ?? searchParams.get("q") ?? "";
  const category = next.category ?? searchParams.get("category") ?? "";
  if (q.trim()) {
    params.set("q", q.trim());
  }
  if (category) {
    params.set("category", category);
  }
  const query = params.toString();
  const base = cataloguePath(pathname);
  return query ? `${base}?${query}` : base;
}

function MobileSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(searchParams.get("q") ?? "");

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    router.push(catalogueHref(pathname, searchParams, { q: query }));
  }

  return (
    <form onSubmit={onSubmit} className="relative">
      <label className="sr-only" htmlFor="store-search-mobile">
        Search for products
      </label>
      <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
        search
      </span>
      <input
        id="store-search-mobile"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search for products..."
        className="field rounded-full py-2 pl-10 pr-4"
      />
    </form>
  );
}

function HeaderSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(searchParams.get("q") ?? "");

  useEffect(() => {
    setQuery(searchParams.get("q") ?? "");
  }, [searchParams]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    router.push(catalogueHref(pathname, searchParams, { q: query }));
  }

  return (
    <form onSubmit={onSubmit} className="relative hidden min-w-0 flex-1 md:block md:max-w-md lg:max-w-lg">
      <label className="sr-only" htmlFor="store-search">
        Search for products
      </label>
      <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
        search
      </span>
      <input
        id="store-search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search for products..."
        className="field rounded-full py-2 pl-10 pr-4"
      />
    </form>
  );
}

function CategoryFilter({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [categories, setCategories] = useState<Category[]>([]);
  const selected = searchParams.get("category") ?? "";

  useEffect(() => {
    let cancelled = false;
    listCategories()
      .then((next) => {
        if (!cancelled) {
          setCategories(next);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCategories([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <label className={compact ? "shrink-0" : "hidden shrink-0 md:block"}>
      <span className="sr-only">Category filter</span>
      <select
        value={selected}
        aria-label="Category filter"
        onChange={(event) => {
          router.push(catalogueHref(pathname, searchParams, { category: event.target.value }));
        }}
        className={`field w-auto rounded-full py-2 pl-3 pr-8 font-label text-label-md ${
          compact ? "max-w-[7.25rem]" : "max-w-[11rem]"
        }`}
      >
        <option value="">All</option>
        {selected && !categories.some((category) => category.slug === selected) && (
          <option value={selected}>{selected}</option>
        )}
        {categories.map((category) => (
          <option key={category.categoryId} value={category.slug}>
            {category.name}
          </option>
        ))}
      </select>
    </label>
  );
}

export function StorefrontHeader() {
  const pathname = usePathname();
  const [count, setCount] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const header = headerRef.current;
    if (!header) {
      return;
    }
    const sync = () => {
      document.documentElement.style.setProperty("--storefront-header-height", `${header.offsetHeight}px`);
    };
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(header);
    return () => observer.disconnect();
  }, [menuOpen]);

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
    setSignedIn(Boolean(readSession()));
    let cancelled = false;
    async function refresh() {
      if (!readSession()) {
        if (!cancelled) {
          setCount(0);
          setSignedIn(false);
        }
        return;
      }
      if (!cancelled) {
        setSignedIn(true);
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
    <header ref={headerRef} className="sticky top-0 z-30 bg-white shadow-soft">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2.5 sm:gap-4 sm:px-8">
        <BrandMark compact />
        <nav aria-label="Primary navigation" className="hidden items-center gap-1 lg:flex">
          {links.map((link) => {
            const active = isActive(pathname, link.match);
            return (
              <Link
                key={link.label}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-md px-2.5 py-1.5 font-label text-label-lg transition ${
                  active ? "text-primary" : "text-navy hover:text-primary"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
        <Suspense fallback={<div className="hidden min-w-0 flex-1 md:block" />}>
          <HeaderSearch />
        </Suspense>
        <Suspense fallback={null}>
          <CategoryFilter />
        </Suspense>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <Link
            href={signedIn ? "/account" : "/login"}
            className="rounded-full p-2 text-navy hover:bg-surface"
            aria-label={signedIn ? "Account" : "Sign in"}
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              person
            </span>
          </Link>
          <button
            type="button"
            onClick={() => openBasket()}
            className="relative rounded-full p-2 text-navy hover:bg-surface"
            aria-label={`Cart, ${count} items`}
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              shopping_cart
            </span>
            <span className="absolute right-0.5 top-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 font-label text-[10px] tabular-nums text-on-primary">
              {count}
            </span>
          </button>
          <button
            type="button"
            className="rounded-full p-2 text-navy hover:bg-surface lg:hidden"
            aria-expanded={menuOpen}
            aria-controls="mobile-storefront-nav"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              {menuOpen ? "close" : "menu"}
            </span>
          </button>
        </div>
      </div>
      <div className="flex items-center gap-2 border-t border-outline px-4 py-2 md:hidden">
        <div className="min-w-0 flex-1">
          <Suspense fallback={null}>
            <MobileSearch />
          </Suspense>
        </div>
        <Suspense fallback={null}>
          <CategoryFilter compact />
        </Suspense>
      </div>
      <RouteLoadingBar />

      {menuOpen && (
        <div className="border-t border-outline bg-white lg:hidden">
          <nav id="mobile-storefront-nav" aria-label="Mobile navigation" className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-3 sm:px-8">
            <Link href="/groceries" className="rounded-md px-3 py-3 font-label text-label-lg text-navy hover:bg-surface">
              Shop groceries
            </Link>
            {links.map((link) => {
              const active = isActive(pathname, link.match);
              return (
                <Link
                  key={link.label}
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-md px-3 py-3 font-label text-label-lg ${
                    active ? "bg-primary text-on-primary" : "text-navy hover:bg-surface"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
            <Link href="/orders" className="rounded-md px-3 py-3 font-label text-label-lg text-navy hover:bg-surface">
              Orders
            </Link>
            <Link href="/track" className="rounded-md px-3 py-3 font-label text-label-lg text-navy hover:bg-surface">
              Track order
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
