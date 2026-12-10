"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ApiError,
  addToCart,
  getAvailabilities,
  getPrices,
  listCategories,
  listProducts,
  type Category,
  type Product,
  type StockAvailability,
  type VariantPrice,
} from "@/lib/api";
import { currentPath, savePendingAdd, signInHref } from "@/lib/auth-redirect";
import { notifyCartChanged, openBasket } from "@/lib/cart-events";
import { formatCents } from "@/lib/money";
import { productPhoto } from "@/lib/product-images";
import { readSession } from "@/lib/session";
import { useRouter } from "next/navigation";

type Shelf = {
  products: Product[];
  prices: Map<string, VariantPrice>;
  stock: Map<string, StockAvailability>;
};

export function GroceryCatalogue({
  variant = "page",
  initialCategory = null,
}: {
  variant?: "home" | "page";
  initialCategory?: string | null;
}) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [selected, setSelected] = useState<string | null>(initialCategory);
  const [query, setQuery] = useState("");
  const [shelf, setShelf] = useState<Shelf | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    listCategories()
      .then(setCategories)
      .catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    setSelected(initialCategory);
  }, [initialCategory]);

  useEffect(() => {
    let cancelled = false;
    setShelf(null);
    setError(null);
    async function load() {
      const products = await listProducts(selected ?? undefined);
      const variantIds = products.flatMap((product) => product.variants.map((item) => item.variantId));
      const [prices, stock] = await Promise.all([getPrices(variantIds), getAvailabilities(variantIds)]);
      if (!cancelled) {
        setShelf({
          products,
          prices: new Map(prices.map((price) => [price.variantId, price])),
          stock: new Map(stock.map((item) => [item.variantId, item])),
        });
      }
    }
    load().catch((caught: unknown) => {
      if (!cancelled) {
        setError(caught instanceof ApiError ? caught.message : "The store could not be reached.");
      }
    });
    return () => {
      cancelled = true;
    };
  }, [selected]);

  const categoryName = useMemo(
    () => new Map(categories.map((category) => [category.categoryId, category.name])),
    [categories],
  );

  const visible = useMemo(() => {
    if (!shelf) {
      return [];
    }
    const needle = query.trim().toLowerCase();
    if (!needle) {
      return shelf.products;
    }
    return shelf.products.filter((product) => {
      const haystack = `${product.name} ${product.description ?? ""} ${categoryName.get(product.categoryId) ?? ""}`.toLowerCase();
      return haystack.includes(needle);
    });
  }, [categoryName, query, shelf]);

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
      setMessage(`${productName} (${label}) was added to your basket.`);
    } catch (caught) {
      setMessage(caught instanceof ApiError ? caught.message : "Could not add that item.");
    } finally {
      setAdding(null);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          {variant === "home" ? (
            <>
              <h2 className="font-headline text-headline-lg text-primary">Good food starts here.</h2>
              <p className="mt-2 max-w-xl font-body text-body-lg text-muted">
                Stock your pantry. Handpicked essentials and hard-to-find favorites, all in one basket.
              </p>
            </>
          ) : (
            <>
              <p className="eyebrow">The pantry</p>
              <h1 className="mt-2 font-headline text-headline-lg text-primary">Shop groceries</h1>
              <p className="mt-2 max-w-prose font-body text-body-lg text-muted">
                The full shelf — search or filter, then add to your basket. Prefer aisles?{" "}
                <Link href="/categories" className="text-primary underline">
                  Browse categories
                </Link>
                .
              </p>
            </>
          )}
        </div>
      </header>

      <div id="categories" className="flex flex-col gap-4 lg:flex-row lg:items-center">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Search the pantry</span>
          <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
            search
          </span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search masala, rice, chai..."
            className="field pl-11"
          />
        </label>
        {categories.length > 0 && (
          <nav
            aria-label="Categories"
            className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden"
          >
            <CategoryChip label="All" active={selected === null} onClick={() => setSelected(null)} />
            {categories.map((category) => (
              <CategoryChip
                key={category.categoryId}
                label={category.name}
                active={selected === category.slug}
                onClick={() => setSelected(category.slug)}
              />
            ))}
          </nav>
        )}
      </div>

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
      {!shelf && !error && <p className="font-body text-body-md text-muted">Loading the shelf…</p>}
      {shelf && visible.length === 0 && (
        <p className="card p-8 font-body text-body-lg text-muted">Nothing is on this shelf yet. Check back soon.</p>
      )}

      {shelf && visible.length > 0 && (
        <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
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
  );
}

function ProductCard({
  product,
  category,
  prices,
  stock,
  adding,
  onAdd,
}: {
  product: Product;
  category: string;
  prices: Map<string, VariantPrice>;
  stock: Map<string, StockAvailability>;
  adding: string | null;
  onAdd: (variantId: string, productName: string, label: string) => void;
}) {
  const [variantId, setVariantId] = useState(product.variants[0]?.variantId ?? "");
  const pack = product.variants.find((item) => item.variantId === variantId) ?? product.variants[0];
  const price = pack ? prices.get(pack.variantId) : undefined;
  const availability = pack ? stock.get(pack.variantId) : undefined;
  const available = availability?.availableQuantity ?? 0;
  const soldOut = !pack || available <= 0;
  const low = !soldOut && available <= 4;

  return (
    <li className="card flex flex-col overflow-hidden">
      <div className="relative h-48 bg-surface">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={productPhoto(product.name, product.imageUrl, category)}
          alt={product.name}
          className="h-full w-full object-cover"
        />
        {soldOut && (
          <span className="absolute left-3 top-3 rounded-md bg-ink px-2 py-1 font-label text-label-sm uppercase tracking-wider text-on-primary">
            Sold out
          </span>
        )}
        {low && (
          <span className="absolute left-3 top-3 rounded-md bg-gold px-2 py-1 font-label text-label-sm uppercase tracking-wider text-on-gold">
            Only {available} left
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <p className="font-label text-label-md uppercase tracking-[0.12em] text-primary">{category}</p>
          <h3 className="mt-1 font-headline text-headline-sm text-on-surface">{product.name}</h3>
          <p className="mt-1 line-clamp-2 font-body text-body-md text-on-surface">
            {product.description ?? "Pantry staple — add a pack to your basket."}
          </p>
        </div>
        {product.variants.length > 1 ? (
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-on-surface">Pack size</span>
            <select
              value={pack?.variantId ?? ""}
              onChange={(event) => setVariantId(event.target.value)}
              className="field py-2"
            >
              {product.variants.map((item) => (
                <option key={item.variantId} value={item.variantId}>
                  {item.label}
                  {prices.get(item.variantId) ? ` · ${formatCents(prices.get(item.variantId)!.amountMinor)}` : ""}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p className="font-body text-body-md text-on-surface">{pack?.label ?? "Coming soon"}</p>
        )}
        <div className="mt-auto flex items-end justify-between gap-3">
          <div>
            <p className="font-headline text-title-lg tabular-nums text-primary">{price ? formatCents(price.amountMinor) : "Price soon"}</p>
            <p className="font-label text-label-md text-on-surface">
              {soldOut ? "Out of stock" : low ? `${available} left` : pack ? `${available} in stock` : ""}
            </p>
          </div>
          <button
            type="button"
            disabled={soldOut || !price || adding === pack?.variantId}
            onClick={() => pack && onAdd(pack.variantId, product.name, pack.label)}
            className={`rounded-full px-4 py-2 font-label text-label-md ${
              soldOut ? "bg-outline text-on-surface" : "bg-primary text-on-primary hover:bg-primary-hover disabled:opacity-50"
            }`}
          >
            {soldOut ? "Unavailable" : adding === pack?.variantId ? "Adding…" : "Add"}
          </button>
        </div>
      </div>
    </li>
  );
}

function CategoryChip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`shrink-0 rounded-full px-4 py-2 font-label text-label-md transition ${
        active ? "bg-primary text-on-primary" : "border border-outline bg-surface-card text-on-surface hover:border-primary"
      }`}
    >
      {label}
    </button>
  );
}
