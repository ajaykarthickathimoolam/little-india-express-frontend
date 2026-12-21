"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ApiError,
  addToCart,
  getAvailabilities,
  getPrices,
  listCategories,
  listProducts,
  searchProducts,
  type Category,
  type Product,
  type StockAvailability,
  type VariantPrice,
} from "@/lib/api";
import { currentPath, savePendingAdd, signInHref } from "@/lib/auth-redirect";
import { notifyCartChanged, openBasket } from "@/lib/cart-events";
import { readSession } from "@/lib/session";
import { CategoryCircles } from "@/components/store/CategoryCircles";
import { ProductCard } from "@/components/store/ProductCard";
import { ProductGridSkeleton } from "@/components/ui/Skeleton";
import { productOnSale } from "@/lib/sale-price";
import { useRouter } from "next/navigation";

type Shelf = {
  products: Product[];
  prices: Map<string, VariantPrice>;
  stock: Map<string, StockAvailability>;
};

export function GroceryCatalogue({
  initialCategory = null,
  initialQuery = "",
  embedded = false,
  saleOnly = false,
}: {
  initialCategory?: string | null;
  initialQuery?: string;
  embedded?: boolean;
  saleOnly?: boolean;
}) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoriesReady, setCategoriesReady] = useState(false);
  const [selected, setSelected] = useState<string | null>(initialCategory);
  const [query, setQuery] = useState(initialQuery);
  const [shelf, setShelf] = useState<Shelf | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const router = useRouter();
  const shelfRef = useRef<HTMLDivElement>(null);
  const skipShelfScroll = useRef(true);

  useEffect(() => {
    listCategories()
      .then(setCategories)
      .catch(() => setCategories([]))
      .finally(() => setCategoriesReady(true));
  }, []);

  useEffect(() => {
    setSelected(initialCategory);
  }, [initialCategory]);

  useEffect(() => {
    if (skipShelfScroll.current) {
      skipShelfScroll.current = false;
      return;
    }
    shelfRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    const selectedButton = document.querySelector<HTMLButtonElement>(
      `nav[aria-label="Shop by category"] button[data-category="${selected ?? "all"}"]`,
    );
    selectedButton?.scrollIntoView({ block: "nearest" });
  }, [selected]);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    let cancelled = false;
    const handle = window.setTimeout(() => {
      setShelf(null);
      setError(null);
      async function load() {
        const needle = query.trim();
        let products: Product[];
        try {
          products = needle
            ? await searchProducts(needle, selected ?? undefined)
            : await listProducts(selected ?? undefined);
        } catch {
          products = await listProducts(selected ?? undefined);
          if (needle) {
            const lowered = needle.toLowerCase();
            products = products.filter((product) => {
              const haystack = `${product.name} ${product.description ?? ""} ${product.variants.map((item) => `${item.sku} ${item.label}`).join(" ")}`.toLowerCase();
              return haystack.includes(lowered);
            });
          }
        }
        const variantIds = products.flatMap((product) => product.variants.map((item) => item.variantId));
        const [prices, stock] = await Promise.all([getPrices(variantIds), getAvailabilities(variantIds)]);
        const priceMap = new Map(prices.map((price) => [price.variantId, price]));
        const saleProducts = saleOnly ? products.filter((product) => productOnSale(product, priceMap)) : products;
        if (!cancelled) {
          setShelf({
            products: saleOnly && saleProducts.length === 0 ? products : saleProducts,
            prices: priceMap,
            stock: new Map(stock.map((item) => [item.variantId, item])),
          });
        }
      }
      load().catch((caught: unknown) => {
        if (!cancelled) {
          setError(caught instanceof ApiError ? caught.message : "The store could not be reached.");
        }
      });
    }, query.trim() ? 250 : 0);
    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [query, selected, saleOnly]);

  const categoryName = useMemo(
    () => new Map(categories.map((category) => [category.categoryId, category.name])),
    [categories],
  );

  const visible = shelf?.products ?? [];

  async function onAdd(variantId: string, productName: string, label: string) {
    if (!readSession()) {
      savePendingAdd({ variantId, productName, label, returnTo: currentPath() });
      router.push(signInHref(currentPath()));
      return;
    }
    setAdding(variantId);
    setMessage(null);
    try {
      await addToCart(variantId, 1);
      notifyCartChanged();
      openBasket();
      setMessage(`${productName} (${label}) was added to your cart.`);
    } catch (caught) {
      setMessage(caught instanceof ApiError ? caught.message : "Could not add that item.");
    } finally {
      setAdding(null);
    }
  }

  const selectedName = categories.find((category) => category.slug === selected)?.name ?? "All groceries";

  return (
    <div className="grid min-w-0 max-w-full gap-4 lg:grid-cols-[16rem_1fr] lg:gap-8">
      <div className="sticky top-[7.9rem] z-20 -mx-4 min-w-0 max-w-[100vw] overflow-hidden border-b border-outline bg-white px-4 py-3 lg:hidden">
        <CategoryCircles
          categories={categories}
          ready={categoriesReady}
          selected={selected}
          onSelect={setSelected}
          showAll
        />
      </div>
      <aside className="card sticky top-[5.25rem] hidden max-h-[calc(100dvh-6.25rem)] self-start overflow-y-auto p-4 lg:block">
        <h2 className="font-headline text-title-md text-navy">Shop by category</h2>
        <div className="mt-3">
          <CategoryCircles
            categories={categories}
            ready={categoriesReady}
            selected={selected}
            onSelect={setSelected}
            showAll
            layout="stack"
          />
        </div>
      </aside>

      <div ref={shelfRef} className="flex min-w-0 scroll-mt-40 flex-col gap-4 lg:scroll-mt-24 lg:gap-6">
        <header className={embedded ? "sr-only" : undefined}>
          <p className="font-body text-body-sm text-muted">
            <Link href="/" className="hover:text-primary">
              Home
            </Link>{" "}
            / {selectedName}
          </p>
          <h1 className="mt-2 font-headline text-headline-md text-navy sm:text-headline-lg">{selectedName}</h1>
        </header>

        <label className="relative hidden w-full max-w-xl md:block">
          <span className="sr-only">Search the pantry</span>
          <span className="material-symbols-outlined pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted">
            search
          </span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search masala, rice, chai..."
            className="field pl-11"
          />
        </label>

        {message && (
          <p className="card px-4 py-3 font-body text-body-md" role="status">
            {message}
          </p>
        )}
        {error && (
          <p className="card px-4 py-3 font-body text-body-md" role="alert">
            {error}
          </p>
        )}
        {!shelf && !error && <ProductGridSkeleton />}
        {shelf && visible.length === 0 && (
          <p className="card p-8 font-body text-body-lg text-muted">Nothing is on this shelf yet. Check back soon.</p>
        )}

        {shelf && visible.length > 0 && (
          <ul className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-3">
            {visible.map((product) => (
              <ProductCard
                key={product.productId}
                product={product}
                category={categoryName.get(product.categoryId) ?? "Pantry"}
                prices={shelf.prices}
                stock={shelf.stock}
                adding={adding}
                onAdd={onAdd}
              />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
