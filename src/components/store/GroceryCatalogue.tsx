"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ApiError,
  addToCart,
  getAvailabilities,
  getPrices,
  listCategories,
  listAllProducts,
  listProducts,
  searchAllProducts,
  searchProducts,
  type Category,
  type Product,
  type StockAvailability,
  type VariantPrice,
} from "@/lib/api";
import { currentPath, savePendingAdd, signInHref } from "@/lib/auth-redirect";
import { notifyCartChanged, openBasket } from "@/lib/cart-events";
import { readSession } from "@/lib/session";
import { ProductCard } from "@/components/store/ProductCard";
import { ProductGridSkeleton } from "@/components/ui/Skeleton";
import { Pager } from "@/components/ui/Pager";
import { productOnSale } from "@/lib/sale-price";
import { useRouter } from "next/navigation";

const PAGE_SIZE = 24;

type Shelf = {
  products: Product[];
  prices: Map<string, VariantPrice>;
  stock: Map<string, StockAvailability>;
  page: number;
  total: number;
  totalPages: number;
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
  const [selected, setSelected] = useState<string | null>(initialCategory);
  const [query, setQuery] = useState(initialQuery);
  const [shelf, setShelf] = useState<Shelf | null>(null);
  const [page, setPage] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const router = useRouter();
  const shelfRef = useRef<HTMLDivElement>(null);
  const skipShelfScroll = useRef(true);

  useEffect(() => {
    listCategories()
      .then(setCategories)
      .catch(() => setCategories([]));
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
  }, [selected]);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    setPage(0);
  }, [query, selected, saleOnly]);

  useEffect(() => {
    let cancelled = false;
    const handle = window.setTimeout(() => {
      setShelf(null);
      setError(null);
      async function load() {
        const needle = query.trim();
        let products: Product[] = [];
        let total = 0;
        let totalPages = 0;
        if (saleOnly) {
          try {
            products = needle
              ? await searchAllProducts(needle, selected ?? undefined)
              : await listAllProducts(selected ?? undefined);
          } catch {
            products = await listAllProducts(selected ?? undefined);
            if (needle) {
              const lowered = needle.toLowerCase();
              products = products.filter((product) => {
                const haystack = `${product.name} ${product.description ?? ""} ${product.variants.map((item) => `${item.sku} ${item.label}`).join(" ")}`.toLowerCase();
                return haystack.includes(lowered);
              });
            }
          }
        } else {
          try {
            const result = needle
              ? await searchProducts(needle, selected ?? undefined, page, PAGE_SIZE)
              : await listProducts({ category: selected, page, size: PAGE_SIZE });
            products = result.items;
            total = result.total;
            totalPages = result.totalPages;
          } catch {
            const result = await listProducts({ category: selected, page, size: PAGE_SIZE });
            products = result.items;
            total = result.total;
            totalPages = result.totalPages;
            if (needle) {
              const lowered = needle.toLowerCase();
              products = products.filter((product) => {
                const haystack = `${product.name} ${product.description ?? ""} ${product.variants.map((item) => `${item.sku} ${item.label}`).join(" ")}`.toLowerCase();
                return haystack.includes(lowered);
              });
            }
          }
        }
        const variantIds = products.flatMap((product) => product.variants.map((item) => item.variantId));
        const [prices, stock] = await Promise.all([getPrices(variantIds), getAvailabilities(variantIds)]);
        const priceMap = new Map(prices.map((price) => [price.variantId, price]));
        const saleProducts = saleOnly ? products.filter((product) => productOnSale(product, priceMap)) : products;
        const visibleSource = saleOnly && saleProducts.length === 0 ? products : saleProducts;
        const paged = saleOnly
          ? visibleSource.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE)
          : visibleSource;
        if (saleOnly) {
          total = visibleSource.length;
          totalPages = Math.max(1, Math.ceil(visibleSource.length / PAGE_SIZE));
        }
        if (!cancelled) {
          setShelf({
            products: paged,
            prices: priceMap,
            stock: new Map(stock.map((item) => [item.variantId, item])),
            page,
            total,
            totalPages,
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
  }, [query, selected, saleOnly, page]);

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
    <div className="min-w-0 max-w-full">
      <div ref={shelfRef} className="flex min-w-0 scroll-mt-[calc(var(--storefront-header-height)+1rem)] flex-col gap-4 lg:gap-6">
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
          <>
            <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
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
            <Pager
              page={shelf.page}
              totalPages={shelf.totalPages}
              total={shelf.total}
              pageSize={PAGE_SIZE}
              onPage={setPage}
              label="Product pages"
            />
          </>
        )}
      </div>
    </div>
  );
}
