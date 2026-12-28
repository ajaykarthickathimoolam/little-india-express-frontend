"use client";

import { FormEvent, Fragment, useCallback, useState } from "react";
import { useAdminLoader } from "@/lib/admin-session";
import {
  ApiError,
  addVariant,
  adminListProducts,
  archiveProduct,
  createProduct,
  adminGetPrices,
  listCategories,
  publishProduct,
  setVariantPrice,
  type Category,
  type Product,
  type VariantPrice,
} from "@/lib/api";
import { formatCents, parseDollarsToCents } from "@/lib/money";
import { isOnSale } from "@/lib/sale-price";
import { productPhoto } from "@/lib/product-images";
import type { Session } from "@/lib/session";
import { AdminTableSkeleton } from "@/components/ui/Skeleton";

const fieldClass = "field";
const labelClass = "font-label text-label-md text-on-surface";

const statusStyles: Record<Product["status"], string> = {
  DRAFT: "border border-outline bg-surface text-on-surface",
  PUBLISHED: "bg-primary text-on-primary",
  ARCHIVED: "bg-ink text-on-primary",
};

export function ProductAdmin() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [prices, setPrices] = useState<Map<string, VariantPrice>>(new Map());
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const load = useCallback(async (session: Session | null) => {
    const admin = session?.roles.includes("ADMIN") ?? false;
    setIsAdmin(admin);
    setError(null);
    if (!admin) {
      setProducts([]);
      setLoaded(true);
      return;
    }
    try {
      const [nextCategories, nextProducts] = await Promise.all([listCategories(), adminListProducts()]);
      setCategories(nextCategories);
      setProducts(nextProducts);
      await refreshPrices(nextProducts);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Products could not be loaded.");
    } finally {
      setLoaded(true);
    }
  }, []);

  useAdminLoader(load);

  async function refreshPrices(nextProducts: Product[]) {
    const ids = nextProducts.flatMap((product) => product.variants.map((variant) => variant.variantId));
    const current = await adminGetPrices(ids);
    setPrices(new Map(current.map((price) => [price.variantId, price])));
  }

  async function run(action: () => Promise<void>) {
    setPending(true);
    setError(null);
    try {
      await action();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "The change could not be saved.");
    } finally {
      setPending(false);
    }
  }

  function replace(updated: Product) {
    setProducts((current) => current.map((product) => (product.productId === updated.productId ? updated : product)));
  }

  function onCreateProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    void run(async () => {
      const created = await createProduct({
        categoryId: String(data.get("categoryId")),
        name: String(data.get("name")),
        description: String(data.get("description") ?? ""),
        imageUrl: String(data.get("imageUrl") ?? ""),
      });
      setProducts((current) => [...current, created].sort((a, b) => a.name.localeCompare(b.name)));
      form.reset();
      setShowCreate(false);
      setExpandedId(created.productId);
    });
  }

  function onAddVariant(productId: string, event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    void run(async () => {
      replace(await addVariant(productId, String(data.get("sku")), String(data.get("label"))));
      form.reset();
    });
  }

  function onSetPrice(variantId: string, event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const cents = parseDollarsToCents(String(data.get("price")));
    const compareRaw = String(data.get("compareAt") ?? "").trim();
    const compareAt = compareRaw ? parseDollarsToCents(compareRaw) : null;
    if (cents === null || cents <= 0) {
      setError("Enter a price like 12.50");
      return;
    }
    if (compareRaw && (compareAt === null || compareAt <= cents)) {
      setError("Compare-at price must be higher than the selling price, like 15.00");
      return;
    }
    void run(async () => {
      const price = await setVariantPrice(variantId, cents, compareAt);
      setPrices((current) => new Map(current).set(variantId, price));
      form.reset();
    });
  }

  function onPublish(productId: string) {
    void run(async () => replace(await publishProduct(productId)));
  }

  function onArchive(productId: string) {
    void run(async () => replace(await archiveProduct(productId)));
  }

  const categoryName = new Map(categories.map((category) => [category.categoryId, category.name]));

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Catalog</p>
          <h1 className="mt-2 font-headline text-headline-lg text-navy">Manage Products</h1>
          <p className="mt-2 max-w-prose font-body text-body-lg text-muted">
            Create a draft, add pack sizes with unique SKUs, set a selling price and optional compare-at offer, then publish. Shoppers only see published products.
          </p>
        </div>
        {isAdmin && categories.length > 0 && (
          <button
            type="button"
            className="btn-primary"
            onClick={() => setShowCreate((open) => !open)}
            aria-expanded={showCreate}
          >
            {showCreate ? "Close form" : "Add product"}
          </button>
        )}
      </header>
      {error && (
        <p className="card p-gutter-md font-body text-body-md" role="alert">
          <span className="mr-2 inline-flex rounded-full bg-secondary px-2 py-0.5 font-body text-label-sm text-on-secondary">Needs attention</span>
          {error}
        </p>
      )}

      {isAdmin && categories.length === 0 && (
        <p className="card p-gutter-lg font-body text-body-md">
          Add a category on the Categories page before creating products.
        </p>
      )}

      {isAdmin && categories.length > 0 && showCreate && (
        <form onSubmit={onCreateProduct} className="grid gap-gutter-md card p-gutter-lg md:grid-cols-2">
          <h2 className="font-headline text-headline-sm text-on-surface md:col-span-2">New product</h2>
          <label className="flex flex-col gap-1">
            <span className={labelClass}>Name</span>
            <input name="name" required maxLength={120} placeholder="Royal Basmati Rice" className={fieldClass} />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelClass}>Category</span>
            <select name="categoryId" required className={fieldClass} defaultValue="">
              <option value="" disabled>
                Choose a category
              </option>
              {categories.map((category) => (
                <option key={category.categoryId} value={category.categoryId}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 md:col-span-2">
            <span className={labelClass}>Description, optional</span>
            <input name="description" maxLength={1000} className={fieldClass} />
          </label>
          <label className="flex flex-col gap-1 md:col-span-2">
            <span className={labelClass}>Image URL, optional</span>
            <input name="imageUrl" type="url" maxLength={500} placeholder="https://" className={fieldClass} />
          </label>
          <div className="flex flex-wrap gap-2 md:col-span-2">
            <button type="submit" disabled={pending} className="btn-primary">
              Create draft
            </button>
            <button type="button" className="btn-ghost" onClick={() => setShowCreate(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {isAdmin && !loaded && <AdminTableSkeleton />}
      {isAdmin && loaded && products.length === 0 && (
        <p className="card p-gutter-lg font-body text-body-md text-on-surface">No products yet. Click Add product to create a draft.</p>
      )}

      {isAdmin && products.length > 0 && (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Category</th>
                <th>Status</th>
                <th>Packs / price</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => {
                const category = categoryName.get(product.categoryId) ?? "Unknown category";
                const open = expandedId === product.productId;
                const packSummary =
                  product.variants.length === 0
                    ? "No packs"
                    : product.variants
                        .map((variant) => {
                          const price = prices.get(variant.variantId);
                          return `${variant.label}${price ? ` ${formatCents(price.amountMinor)}${isOnSale(price) ? " sale" : ""}` : ""}`;
                        })
                        .join(" · ");
                return (
                  <Fragment key={product.productId}>
                    <tr className={open ? "is-selected" : undefined}>
                      <td>
                        <button
                          type="button"
                          className="flex items-center gap-3 text-left"
                          onClick={() => setExpandedId(open ? null : product.productId)}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={productPhoto(product.name, product.imageUrl, category)}
                            alt=""
                            className="h-12 w-12 shrink-0 rounded-lg object-cover"
                          />
                          <span>
                            <span className="block font-headline text-title-md text-on-surface">{product.name}</span>
                            {product.description && (
                              <span className="mt-0.5 line-clamp-1 block font-body text-body-sm text-muted">{product.description}</span>
                            )}
                          </span>
                        </button>
                      </td>
                      <td>{category}</td>
                      <td>
                        <span className={`inline-flex rounded-full px-3 py-1 font-label text-label-md ${statusStyles[product.status]}`}>
                          {product.status}
                        </span>
                      </td>
                      <td className="font-body text-body-md tabular-nums text-primary">{packSummary}</td>
                      <td>
                        <div className="flex flex-wrap items-center gap-2">
                          <button type="button" className="row-open" onClick={() => setExpandedId(open ? null : product.productId)}>
                            {open ? "Hide packs" : "Edit packs"}
                          </button>
                          {product.status === "DRAFT" && (
                            <button type="button" onClick={() => onPublish(product.productId)} disabled={pending} className="btn-primary px-3 py-1.5 text-label-md">
                              Publish
                            </button>
                          )}
                          {product.status !== "ARCHIVED" && (
                            <button type="button" onClick={() => onArchive(product.productId)} disabled={pending} className="btn-ghost px-3 py-1.5 text-label-md">
                              Archive
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                    {open && (
                      <tr className="is-selected">
                        <td colSpan={5}>
                          {product.variants.length === 0 ? (
                            <p className="font-body text-body-md text-on-surface">No pack sizes yet. Add one before publishing.</p>
                          ) : (
                            <table className="admin-table">
                              <thead>
                                <tr>
                                  <th>Pack size</th>
                                  <th>SKU</th>
                                  <th>Variant id</th>
                                  <th>Price</th>
                                  <th>Update price</th>
                                </tr>
                              </thead>
                              <tbody>
                                {product.variants.map((variant) => {
                                  const price = prices.get(variant.variantId);
                                  return (
                                    <tr key={variant.variantId}>
                                      <td>{variant.label}</td>
                                      <td className="font-mono text-mono-md">{variant.sku}</td>
                                      <td className="max-w-40 truncate font-mono text-mono-sm text-on-surface/70" title={variant.variantId}>
                                        {variant.variantId}
                                      </td>
                                      <td className="font-headline text-title-md tabular-nums text-primary">
                                        {price ? (
                                          <span>
                                            {formatCents(price.amountMinor)}
                                            {isOnSale(price) && price.compareAtMinor ? (
                                              <span className="mt-1 block font-body text-body-sm text-muted line-through">
                                                {formatCents(price.compareAtMinor)}
                                              </span>
                                            ) : null}
                                          </span>
                                        ) : (
                                          "No price"
                                        )}
                                      </td>
                                      <td>
                                        <form onSubmit={(event) => onSetPrice(variant.variantId, event)} className="flex flex-wrap items-center gap-2">
                                          <label className="sr-only" htmlFor={`price-${variant.variantId}`}>
                                            Selling price for {variant.label}
                                          </label>
                                          <input
                                            id={`price-${variant.variantId}`}
                                            name="price"
                                            required
                                            inputMode="decimal"
                                            placeholder="12.50"
                                            className={`${fieldClass} w-28 font-mono`}
                                          />
                                          <label className="sr-only" htmlFor={`compare-${variant.variantId}`}>
                                            Compare-at price for {variant.label}
                                          </label>
                                          <input
                                            id={`compare-${variant.variantId}`}
                                            name="compareAt"
                                            inputMode="decimal"
                                            placeholder="Compare-at"
                                            className={`${fieldClass} w-28 font-mono`}
                                          />
                                          <button type="submit" disabled={pending} className="btn-primary px-3 py-2 text-label-md">
                                            Set price
                                          </button>
                                        </form>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          )}
                          {product.status !== "ARCHIVED" && (
                            <form onSubmit={(event) => onAddVariant(product.productId, event)} className="mt-4 flex flex-wrap items-end gap-3">
                              <label className="flex min-w-40 flex-1 flex-col gap-1">
                                <span className={labelClass}>SKU</span>
                                <input name="sku" required maxLength={40} placeholder="RICE-BAS-5KG" className={`${fieldClass} font-mono uppercase`} />
                              </label>
                              <label className="flex min-w-32 flex-1 flex-col gap-1">
                                <span className={labelClass}>Pack size</span>
                                <input name="label" required maxLength={60} placeholder="5 kg" className={fieldClass} />
                              </label>
                              <button type="submit" disabled={pending} className="btn-ghost">
                                Add pack size
                              </button>
                            </form>
                          )}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
