"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useAdminLoader } from "@/lib/admin-session";
import {
  ApiError,
  adminListCombos,
  adminListProducts,
  createCombo,
  adminGetPrices,
  listCategories,
  type Category,
  type ComboItem,
  type ComboPack,
  type Product,
  type VariantPrice,
} from "@/lib/api";
import { formatCents, parseDollarsToCents } from "@/lib/money";
import { productPhoto } from "@/lib/product-images";
import { isComboCategory } from "@/lib/store-merch";
import type { Session } from "@/lib/session";
import { ComboFan } from "@/components/store/ComboFan";
import { QtyStepper } from "@/components/ui/QtyStepper";
import { AdminTableSkeleton } from "@/components/ui/Skeleton";

const fieldClass = "field";
const labelClass = "font-label text-label-md text-on-surface";
const PACK_PAGE_SIZE = 20;

function packPageItems(current: number, total: number): Array<number | "ellipsis"> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, index) => index + 1);
  }
  const items: Array<number | "ellipsis"> = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) {
    items.push("ellipsis");
  }
  for (let page = start; page <= end; page += 1) {
    items.push(page);
  }
  if (end < total - 1) {
    items.push("ellipsis");
  }
  items.push(total);
  return items;
}

type Pick = {
  variantId: string;
  productId: string;
  productName: string;
  label: string;
  sku: string;
  quantity: number;
  imageUrl: string | null;
  categoryName: string | null;
};

function suggestSku(name: string) {
  const cleaned = name
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const sku = cleaned.startsWith("COMBO-") || cleaned === "COMBO" ? cleaned : `COMBO-${cleaned}`;
  return sku.slice(0, 40).replace(/-$/g, "") || "COMBO-PACK";
}

function pickAsItem(pick: Pick): ComboItem {
  return {
    variantId: pick.variantId,
    productId: pick.productId,
    productName: pick.productName,
    sku: pick.sku,
    label: pick.label,
    quantity: pick.quantity,
    imageUrl: pick.imageUrl,
    categoryName: pick.categoryName,
  };
}

export function ComboAdmin() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [combos, setCombos] = useState<ComboPack[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [prices, setPrices] = useState<Map<string, VariantPrice>>(new Map());
  const [picks, setPicks] = useState<Pick[]>([]);
  const [query, setQuery] = useState("");
  const [packPage, setPackPage] = useState(1);
  const [name, setName] = useState("");
  const [nameTouched, setNameTouched] = useState(false);
  const [sku, setSku] = useState("COMBO-PACK");
  const [skuTouched, setSkuTouched] = useState(false);
  const [packLabel, setPackLabel] = useState("1 pack");
  const [stock, setStock] = useState("10");
  const [price, setPrice] = useState("");
  const [compareAt, setCompareAt] = useState("");
  const [compareTouched, setCompareTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async (session: Session | null) => {
    const admin = session?.roles.includes("ADMIN") ?? false;
    setIsAdmin(admin);
    setError(null);
    if (!admin) {
      setLoaded(true);
      return;
    }
    try {
      const [nextCategories, nextProducts, nextCombos] = await Promise.all([
        listCategories(),
        adminListProducts(),
        adminListCombos(),
      ]);
      setCategories(nextCategories);
      setProducts(nextProducts);
      setCombos(nextCombos);
      const ids = [
        ...nextProducts.flatMap((product) => product.variants.map((variant) => variant.variantId)),
        ...nextCombos.flatMap((combo) => (combo.variantId ? [combo.variantId] : [])),
      ];
      const current = await adminGetPrices(ids);
      setPrices(new Map(current.map((item) => [item.variantId, item])));
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Combos could not be loaded.");
    } finally {
      setLoaded(true);
    }
  }, []);

  useAdminLoader(load);

  const categoryName = useMemo(
    () => new Map(categories.map((category) => [category.categoryId, category.name])),
    [categories],
  );

  const comboCategoryIds = useMemo(
    () => new Set(categories.filter(isComboCategory).map((category) => category.categoryId)),
    [categories],
  );

  const choices = useMemo(
    () =>
      products.filter(
        (product) => product.status === "PUBLISHED" && !comboCategoryIds.has(product.categoryId) && product.variants.length > 0,
      ),
    [comboCategoryIds, products],
  );

  const visibleChoices = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) {
      return choices;
    }
    return choices.filter((product) => {
      const haystack = `${product.name} ${product.variants.map((variant) => `${variant.label} ${variant.sku}`).join(" ")}`.toLowerCase();
      return haystack.includes(needle);
    });
  }, [choices, query]);

  const packPageCount = Math.max(1, Math.ceil(visibleChoices.length / PACK_PAGE_SIZE));
  const pagedChoices = visibleChoices.slice((packPage - 1) * PACK_PAGE_SIZE, packPage * PACK_PAGE_SIZE);
  const packRangeStart = visibleChoices.length === 0 ? 0 : (packPage - 1) * PACK_PAGE_SIZE + 1;
  const packRangeEnd = Math.min(packPage * PACK_PAGE_SIZE, visibleChoices.length);

  useEffect(() => {
    setPackPage(1);
  }, [query]);

  useEffect(() => {
    if (packPage > packPageCount) {
      setPackPage(packPageCount);
    }
  }, [packPage, packPageCount]);

  const pickedIds = useMemo(() => new Set(picks.map((item) => item.variantId)), [picks]);
  const previewItems = picks.map(pickAsItem);
  const pricedPicks = picks.map((item) => {
    const unitMinor = prices.get(item.variantId)?.amountMinor;
    return {
      ...item,
      unitMinor,
      lineMinor: typeof unitMinor === "number" ? unitMinor * item.quantity : null,
    };
  });
  const packValue = pricedPicks.reduce((sum, item) => sum + (item.lineMinor ?? 0), 0);
  const missingPriceCount = pricedPicks.filter((item) => item.lineMinor === null).length;
  const sellingMinor = parseDollarsToCents(price);
  const savings = sellingMinor !== null && packValue > sellingMinor ? packValue - sellingMinor : null;

  useEffect(() => {
    if (nameTouched) {
      return;
    }
    const nextName = picks.length > 0 ? `${picks.map((item) => item.productName).join(" and ")} Combo` : "";
    setName(nextName);
    if (!skuTouched) {
      setSku(nextName ? suggestSku(nextName) : "COMBO-PACK");
    }
  }, [nameTouched, picks, skuTouched]);

  useEffect(() => {
    if (compareTouched) {
      return;
    }
    setCompareAt(packValue > 0 && missingPriceCount === 0 ? (packValue / 100).toFixed(2) : "");
  }, [compareTouched, missingPriceCount, packValue]);

  function addPick(product: Product, variantId: string) {
    const variant = product.variants.find((item) => item.variantId === variantId);
    if (!variant) {
      return;
    }
    setPicks((current) => {
      if (current.some((item) => item.variantId === variant.variantId)) {
        return current;
      }
      return [
        ...current,
        {
          variantId: variant.variantId,
          productId: product.productId,
          productName: product.name,
          label: variant.label,
          sku: variant.sku,
          quantity: 1,
          imageUrl: product.imageUrl,
          categoryName: categoryName.get(product.categoryId) ?? null,
        },
      ];
    });
  }

  function resetBuilder(form: HTMLFormElement) {
    setPicks([]);
    setName("");
    setNameTouched(false);
    setSku("COMBO-PACK");
    setSkuTouched(false);
    setPackLabel("1 pack");
    setStock("10");
    setPrice("");
    setCompareAt("");
    setCompareTouched(false);
    form.reset();
  }

  function onCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const amountMinor = parseDollarsToCents(price);
    const compareRaw = compareAt.trim();
    const compareAtMinor = compareRaw ? parseDollarsToCents(compareRaw) : null;
    const stockOnHand = Number(stock);
    if (picks.length < 2) {
      setError("Pick at least two published packs.");
      return;
    }
    if (amountMinor === null || amountMinor <= 0) {
      setError("Enter a selling price like 18.99");
      return;
    }
    if (compareRaw && (compareAtMinor === null || compareAtMinor <= amountMinor)) {
      setError("Compare-at price must be higher than the selling price.");
      return;
    }
    if (!Number.isInteger(stockOnHand) || stockOnHand < 1) {
      setError("Enter opening stock of at least 1.");
      return;
    }
    setPending(true);
    setError(null);
    setMessage(null);
    void createCombo({
      name: name.trim(),
      sku: sku.trim(),
      packLabel: packLabel.trim() || "1 pack",
      items: picks.map((item) => ({ variantId: item.variantId, quantity: item.quantity })),
      amountMinor,
      compareAtMinor,
      stockOnHand,
      safetyStock: 0,
    })
      .then(async (created) => {
        setCombos((current) => [...current, created].sort((a, b) => a.name.localeCompare(b.name)));
        if (created.variantId) {
          const nextPrices = await adminGetPrices([created.variantId]);
          setPrices((current) => {
            const copy = new Map(current);
            nextPrices.forEach((item) => copy.set(item.variantId, item));
            return copy;
          });
        }
        resetBuilder(form);
        setMessage(`${created.name} is published with SKU ${created.sku ?? sku}.`);
      })
      .catch((caught: unknown) => setError(caught instanceof ApiError ? caught.message : "The combo could not be saved."))
      .finally(() => setPending(false));
  }

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="eyebrow">Catalog</p>
          <h1 className="mt-2 font-headline text-headline-lg text-navy">Combo builder</h1>
          <p className="mt-2 max-w-2xl font-body text-body-lg text-muted">
            Choose packs from the shelf, preview the bundle, then publish a priced combo to Combo Deals.
          </p>
        </div>
        {loaded && isAdmin && (
          <div className="flex flex-wrap gap-2">
            <span className="rounded-full bg-white px-3 py-1.5 font-label text-label-md text-navy shadow-card">
              {choices.length} packs ready
            </span>
            <span className="rounded-full bg-white px-3 py-1.5 font-label text-label-md text-navy shadow-card">
              {combos.length} combos live
            </span>
          </div>
        )}
      </header>

      {error && (
        <p className="rounded-2xl border border-alert/20 bg-white px-4 py-3 font-body text-body-md text-alert" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="rounded-2xl border border-secondary/20 bg-white px-4 py-3 font-body text-body-md text-secondary" role="status">
          {message}
        </p>
      )}
      {!isAdmin && loaded && <p className="card p-gutter-lg font-body text-body-md">Admin access is required to build combos.</p>}
      {isAdmin && !loaded && <AdminTableSkeleton />}

      {isAdmin && loaded && (
        <>
          <form onSubmit={onCreate} className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
            <section className="rounded-3xl border border-outline/70 bg-white p-4 shadow-card sm:p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-headline text-headline-sm text-navy">Choose packs</h2>
                  <p className="mt-1 font-body text-body-sm text-muted">Add at least two published products.</p>
                </div>
                <label className="relative w-full sm:max-w-xs">
                  <span className="sr-only">Search packs</span>
                  <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
                    search
                  </span>
                  <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search rice, dal, spice..."
                    className={`${fieldClass} pl-11`}
                  />
                </label>
              </div>

              {choices.length === 0 ? (
                <p className="mt-6 rounded-2xl bg-surface px-4 py-5 font-body text-body-md text-muted">
                  Publish at least two regular products before building a combo.
                </p>
              ) : visibleChoices.length === 0 ? (
                <p className="mt-6 rounded-2xl bg-surface px-4 py-5 font-body text-body-md text-muted">No packs match that search.</p>
              ) : (
                <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                  {pagedChoices.map((product) => {
                    const category = categoryName.get(product.categoryId);
                    const fromPrice = product.variants
                      .map((variant) => prices.get(variant.variantId)?.amountMinor)
                      .filter((value): value is number => typeof value === "number")
                      .sort((a, b) => a - b)[0];
                    return (
                      <li key={product.productId} className="flex gap-3 rounded-2xl border border-outline/70 bg-[#fbfaf7] p-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={productPhoto(product.name, product.imageUrl, category)}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          className="h-20 w-20 shrink-0 rounded-xl object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-headline text-title-md text-navy">{product.name}</p>
                          <p className="mt-0.5 font-body text-body-sm text-muted">
                            {category ?? "Pantry"}
                            {fromPrice !== undefined ? ` · from ${formatCents(fromPrice)}` : ""}
                          </p>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {product.variants.map((variant) => {
                              const added = pickedIds.has(variant.variantId);
                              return (
                                <button
                                  key={variant.variantId}
                                  type="button"
                                  disabled={added}
                                  onClick={() => addPick(product, variant.variantId)}
                                  className={`rounded-full px-2.5 py-1 font-label text-label-sm transition ${
                                    added
                                      ? "bg-secondary/10 text-secondary"
                                      : "bg-white text-navy ring-1 ring-outline hover:ring-primary"
                                  }`}
                                >
                                  {added ? "Added" : `Add ${variant.label}`}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
              {visibleChoices.length > PACK_PAGE_SIZE && (
                <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="font-body text-body-sm text-muted">
                    Showing {packRangeStart}–{packRangeEnd} of {visibleChoices.length} packs
                  </p>
                  <nav aria-label="Pack pages" className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={packPage <= 1}
                      onClick={() => setPackPage((current) => Math.max(1, current - 1))}
                      className="rounded-full px-3 py-1.5 font-label text-label-sm text-navy ring-1 ring-outline hover:ring-primary disabled:opacity-40"
                    >
                      Previous
                    </button>
                    {packPageItems(packPage, packPageCount).map((item, index) =>
                      item === "ellipsis" ? (
                        <span key={`ellipsis-${index}`} className="px-1 font-label text-label-md text-muted" aria-hidden="true">
                          …
                        </span>
                      ) : (
                        <button
                          key={item}
                          type="button"
                          aria-current={item === packPage ? "page" : undefined}
                          aria-label={`Page ${item}`}
                          onClick={() => setPackPage(item)}
                          className={`min-w-8 rounded-full px-2.5 py-1.5 font-label text-label-sm ${
                            item === packPage ? "bg-primary text-white" : "text-navy ring-1 ring-outline hover:ring-primary"
                          }`}
                        >
                          {item}
                        </button>
                      ),
                    )}
                    <button
                      type="button"
                      disabled={packPage >= packPageCount}
                      onClick={() => setPackPage((current) => Math.min(packPageCount, current + 1))}
                      className="rounded-full px-3 py-1.5 font-label text-label-sm text-navy ring-1 ring-outline hover:ring-primary disabled:opacity-40"
                    >
                      Next
                    </button>
                  </nav>
                </div>
              )}
            </section>

            <aside className="rounded-3xl border border-outline/70 bg-white p-5 shadow-card xl:sticky xl:top-6">
              <div className="overflow-hidden rounded-2xl bg-[linear-gradient(180deg,#fff7ef,#f4f6fb)]">
                <div className="h-44">
                  {previewItems.length > 0 ? (
                    <ComboFan items={previewItems} size="card" />
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
                      <span className="material-symbols-outlined text-3xl text-primary">package_2</span>
                      <p className="font-body text-body-sm text-muted">Selected packs will fan out here.</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-headline text-headline-sm text-navy">This combo</h2>
                  <span className="font-label text-label-sm text-muted">
                    {picks.length} {picks.length === 1 ? "pack" : "packs"}
                  </span>
                </div>
                {picks.length === 0 ? (
                  <p className="mt-3 font-body text-body-sm text-muted">Add packs from the shelf to start the bundle.</p>
                ) : (
                  <ul className="mt-3 flex flex-col gap-2">
                    {pricedPicks.map((item) => (
                      <li key={item.variantId} className="rounded-2xl bg-surface px-3 py-2.5">
                        <div className="flex items-start gap-3">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={productPhoto(item.productName, item.imageUrl, item.categoryName)}
                            alt=""
                            loading="lazy"
                            decoding="async"
                            className="h-11 w-11 rounded-lg object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="font-label text-label-md text-navy">{item.productName}</p>
                            <p className="font-body text-body-sm text-muted">
                              {item.label}
                              {item.unitMinor !== undefined
                                ? ` · ${item.quantity} × ${formatCents(item.unitMinor)}`
                                : " · Price unavailable"}
                            </p>
                          </div>
                          <p className="shrink-0 font-label text-label-md text-navy">
                            {item.lineMinor !== null ? formatCents(item.lineMinor) : "—"}
                          </p>
                          <button
                            type="button"
                            className="rounded-full p-1 text-muted hover:bg-white hover:text-alert"
                            aria-label={`Remove ${item.productName}`}
                            onClick={() => setPicks((current) => current.filter((pick) => pick.variantId !== item.variantId))}
                          >
                            <span className="material-symbols-outlined text-[1.15rem]">close</span>
                          </button>
                        </div>
                        <div className="mt-2 flex justify-end">
                          <QtyStepper
                            value={item.quantity}
                            onChange={(quantity) =>
                              setPicks((current) =>
                                current.map((pick) => (pick.variantId === item.variantId ? { ...pick, quantity } : pick)),
                              )
                            }
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-3 rounded-2xl border border-primary/15 bg-[#fff7ef] px-3 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-label text-label-md text-navy">Added products total</span>
                    <span className="font-headline text-title-md text-primary">{formatCents(packValue)}</span>
                  </div>
                  <p className="mt-1 font-body text-body-sm text-muted">
                    {picks.length === 0
                      ? "Add packs and the total updates here."
                      : missingPriceCount > 0
                        ? `${missingPriceCount} ${missingPriceCount === 1 ? "pack has" : "packs have"} no price yet.`
                        : "This is the combined shelf price of the packs you added."}
                  </p>
                </div>
              </div>

              <div className="mt-5 grid gap-3">
                <label className="flex flex-col gap-1">
                  <span className={labelClass}>Combo name</span>
                  <input
                    name="name"
                    required
                    maxLength={120}
                    value={name}
                    onChange={(event) => {
                      setNameTouched(true);
                      setName(event.target.value);
                      if (!skuTouched) {
                        setSku(suggestSku(event.target.value));
                      }
                    }}
                    className={fieldClass}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className={labelClass}>Combo SKU</span>
                  <input
                    name="sku"
                    required
                    maxLength={40}
                    value={sku}
                    onChange={(event) => {
                      setSkuTouched(true);
                      setSku(event.target.value.toUpperCase());
                    }}
                    className={`${fieldClass} font-mono uppercase`}
                  />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className={labelClass}>Pack label</span>
                    <input
                      name="packLabel"
                      maxLength={60}
                      value={packLabel}
                      onChange={(event) => setPackLabel(event.target.value)}
                      className={fieldClass}
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className={labelClass}>Opening stock</span>
                    <input
                      name="stock"
                      type="number"
                      min={1}
                      required
                      value={stock}
                      onChange={(event) => setStock(event.target.value)}
                      className={fieldClass}
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className={labelClass}>Selling price</span>
                    <input
                      name="price"
                      required
                      inputMode="decimal"
                      placeholder="18.99"
                      value={price}
                      onChange={(event) => setPrice(event.target.value)}
                      className={fieldClass}
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className={labelClass}>Compare-at</span>
                    <input
                      name="compareAt"
                      inputMode="decimal"
                      placeholder={packValue > 0 ? (packValue / 100).toFixed(2) : "22.99"}
                      value={compareAt}
                      onChange={(event) => {
                        setCompareTouched(true);
                        setCompareAt(event.target.value);
                      }}
                      className={fieldClass}
                    />
                  </label>
                </div>
              </div>

              <div className="mt-4 rounded-2xl bg-navy px-4 py-3 text-white">
                <div className="flex items-center justify-between gap-3 font-body text-body-sm text-white/75">
                  <span>Added products total</span>
                  <span>{formatCents(packValue)}</span>
                </div>
                <div className="mt-1 flex items-center justify-between gap-3">
                  <span className="font-label text-label-md">Combo price</span>
                  <span className="font-headline text-title-md">{sellingMinor !== null ? formatCents(sellingMinor) : "—"}</span>
                </div>
                {savings !== null && (
                  <p className="mt-1 font-body text-body-sm text-[#ffd7b0]">Shoppers save {formatCents(savings)} against the separate packs.</p>
                )}
              </div>

              <button type="submit" disabled={pending} className="btn-primary mt-4 w-full rounded-full">
                {pending ? "Publishing…" : "Publish combo"}
              </button>
            </aside>
          </form>

          <section className="flex flex-col gap-4">
            <div className="flex items-end justify-between gap-3">
              <h2 className="font-headline text-headline-sm text-navy">Published combos</h2>
              <p className="font-body text-body-sm text-muted">{combos.length} packs on the shelf</p>
            </div>
            {combos.length === 0 ? (
              <p className="rounded-3xl border border-dashed border-outline bg-white px-5 py-8 text-center font-body text-body-md text-muted">
                No combo packs yet. Build the first one above.
              </p>
            ) : (
              <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {combos.map((combo) => {
                  const comboPrice = combo.variantId ? prices.get(combo.variantId) : undefined;
                  return (
                    <li key={combo.productId} className="overflow-hidden rounded-3xl border border-outline/70 bg-white shadow-card">
                      <div className="h-40">
                        {combo.items.length > 0 ? (
                          <ComboFan items={combo.items} size="card" />
                        ) : (
                          <div className="flex h-full items-center justify-center bg-surface font-body text-body-sm text-muted">
                            No linked packs
                          </div>
                        )}
                      </div>
                      <div className="p-4">
                        <div className="flex items-start justify-between gap-3">
                          <p className="min-w-0 font-headline text-title-md text-navy">{combo.name}</p>
                          <span className="shrink-0 rounded-full bg-secondary/10 px-2 py-0.5 font-label text-label-sm text-secondary">
                            {combo.status}
                          </span>
                        </div>
                        <p className="mt-1 font-mono text-mono-sm text-muted">
                          {combo.sku ?? "No SKU"}
                          {comboPrice ? ` · ${formatCents(comboPrice.amountMinor)}` : ""}
                        </p>
                        <p className="mt-2 line-clamp-2 font-body text-body-sm text-muted">
                          {combo.items.length > 0
                            ? combo.items.map((item) => `${item.quantity} × ${item.productName}`).join(" · ")
                            : combo.description ?? "No linked packs yet."}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
