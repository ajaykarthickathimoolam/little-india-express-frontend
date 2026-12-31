"use client";

import { ChangeEvent, FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAdminLoader } from "@/lib/admin-session";
import {
  ApiError,
  adminGetPrices,
  adminListOffers,
  adminListProducts,
  createOffer,
  deleteOffer,
  listCategories,
  offerBannerUrl,
  setOfferEnabled,
  updateOffer,
  type Category,
  type OfferCampaign,
  type OfferStatus,
  type Product,
  type VariantPrice,
} from "@/lib/api";
import { formatCents } from "@/lib/money";
import { productPhoto } from "@/lib/product-images";
import type { Session } from "@/lib/session";
import { AdminTableSkeleton } from "@/components/ui/Skeleton";

const fieldClass = "field";
const labelClass = "font-label text-label-md text-on-surface";
const DEFAULT_TITLE = "Mega Savings at Little India Express!";
const MAX_BANNER_BYTES = 5 * 1024 * 1024;
const BANNER_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_ITEMS = 20;

const statusStyles: Record<OfferStatus, { label: string; tone: string }> = {
  LIVE: { label: "Live", tone: "bg-secondary/10 text-secondary" },
  SCHEDULED: { label: "Scheduled", tone: "bg-[#e8eefb] text-navy" },
  EXPIRED: { label: "Expired", tone: "bg-surface text-muted" },
  DISABLED: { label: "Disabled", tone: "bg-alert/10 text-alert" },
};

type DraftItem = { productId: string; title: string; discount: string };

function toLocalInput(date: Date) {
  const shifted = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return shifted.toISOString().slice(0, 16);
}

function defaultWindow() {
  const start = new Date();
  start.setSeconds(0, 0);
  const end = new Date(start.getTime() + 7 * 24 * 60 * 60 * 1000);
  return { start: toLocalInput(start), end: toLocalInput(end) };
}

function formatWhen(value: string) {
  return new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

/** Mirrors the backend rounding so the preview matches the shop price. */
function discounted(amountMinor: number, percent: number) {
  const result = Math.floor((amountMinor * (100 - percent) + 50) / 100);
  return Math.max(1, Math.min(result, amountMinor - 1));
}

function parseDiscount(value: string) {
  const percent = Number(value);
  return Number.isInteger(percent) && percent >= 1 && percent <= 90 ? percent : null;
}

export function OfferAdmin() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [campaigns, setCampaigns] = useState<OfferCampaign[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [prices, setPrices] = useState<Map<string, VariantPrice>>(new Map());
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const [editing, setEditing] = useState<OfferCampaign | null>(null);
  const [title, setTitle] = useState(DEFAULT_TITLE);
  const [subtitle, setSubtitle] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [banner, setBanner] = useState<File | null>(null);
  const [bannerPreview, setBannerPreview] = useState<string | null>(null);
  const [items, setItems] = useState<DraftItem[]>([]);
  const [query, setQuery] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const noticeRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (error || message) {
      noticeRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [error, message]);

  const load = useCallback(async (session: Session | null) => {
    const admin = session?.roles.includes("ADMIN") ?? false;
    setIsAdmin(admin);
    setError(null);
    if (!admin) {
      setLoaded(true);
      return;
    }
    try {
      const [nextCampaigns, nextProducts, nextCategories] = await Promise.all([
        adminListOffers(),
        adminListProducts(),
        listCategories(),
      ]);
      const current = await adminGetPrices(nextProducts.flatMap((product) => product.variants.map((variant) => variant.variantId)));
      setCampaigns(nextCampaigns);
      setProducts(nextProducts);
      setCategories(nextCategories);
      setPrices(new Map(current.map((price) => [price.variantId, price])));
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Offers could not be loaded.");
    } finally {
      setLoaded(true);
    }
  }, []);

  useAdminLoader(load);

  useEffect(() => {
    const next = defaultWindow();
    setStartsAt(next.start);
    setEndsAt(next.end);
  }, []);

  useEffect(() => {
    if (!banner) {
      setBannerPreview(null);
      return;
    }
    const url = URL.createObjectURL(banner);
    setBannerPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [banner]);

  const categoryName = useMemo(() => new Map(categories.map((category) => [category.categoryId, category.name])), [categories]);
  const productById = useMemo(() => new Map(products.map((product) => [product.productId, product])), [products]);

  const regularPrice = useCallback(
    (product: Product) => {
      const amounts = product.variants
        .map((variant) => prices.get(variant.variantId)?.amountMinor)
        .filter((value): value is number => typeof value === "number");
      return amounts.length > 0 ? Math.min(...amounts) : null;
    },
    [prices],
  );

  const choices = useMemo(
    () => products.filter((product) => product.status === "PUBLISHED" && regularPrice(product) !== null),
    [products, regularPrice],
  );

  const pickedIds = useMemo(() => new Set(items.map((item) => item.productId)), [items]);
  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return choices.filter((product) => {
      if (pickedIds.has(product.productId)) {
        return false;
      }
      if (!needle) {
        return true;
      }
      const haystack = `${product.name} ${categoryName.get(product.categoryId) ?? ""} ${product.variants.map((variant) => variant.sku).join(" ")}`;
      return haystack.toLowerCase().includes(needle);
    });
  }, [categoryName, choices, pickedIds, query]);

  function resetForm() {
    const next = defaultWindow();
    setEditing(null);
    setTitle(DEFAULT_TITLE);
    setSubtitle("");
    setStartsAt(next.start);
    setEndsAt(next.end);
    setBanner(null);
    setItems([]);
    setQuery("");
    if (fileInput.current) {
      fileInput.current.value = "";
    }
  }

  function startEdit(campaign: OfferCampaign) {
    setEditing(campaign);
    setTitle(campaign.title);
    setSubtitle(campaign.subtitle ?? "");
    setStartsAt(toLocalInput(new Date(campaign.startsAt)));
    setEndsAt(toLocalInput(new Date(campaign.endsAt)));
    setBanner(null);
    setItems(campaign.items.map((item) => ({ productId: item.productId, title: item.title, discount: String(item.discountPercent) })));
    setQuery("");
    setError(null);
    setMessage(null);
    if (fileInput.current) {
      fileInput.current.value = "";
    }
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function onBanner(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    if (!file) {
      return;
    }
    if (!BANNER_TYPES.includes(file.type)) {
      setError("Banner must be a JPEG, PNG or WebP image.");
      event.target.value = "";
      return;
    }
    if (file.size > MAX_BANNER_BYTES) {
      setError("Banner image must be 5 MB or smaller.");
      event.target.value = "";
      return;
    }
    setError(null);
    setBanner(file);
  }

  function addItem(product: Product) {
    if (items.length >= MAX_ITEMS) {
      setError(`An offer can include at most ${MAX_ITEMS} products.`);
      return;
    }
    setItems((current) => [...current, { productId: product.productId, title: product.name, discount: "10" }]);
  }

  function patchItem(productId: string, patch: Partial<DraftItem>) {
    setItems((current) => current.map((item) => (item.productId === productId ? { ...item, ...patch } : item)));
  }

  function moveItem(index: number, delta: number) {
    setItems((current) => {
      const target = index + delta;
      if (target < 0 || target >= current.length) {
        return current;
      }
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  async function run(action: () => Promise<string>, fallback: string) {
    setPending(true);
    setError(null);
    setMessage(null);
    try {
      const done = await action();
      setCampaigns(await adminListOffers());
      setMessage(done);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : fallback);
    } finally {
      setPending(false);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const start = new Date(startsAt);
    const end = new Date(endsAt);
    if (!editing && !banner) {
      setError("Upload a banner image for this offer.");
      return;
    }
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
      setError("Expiry must be after the start date.");
      return;
    }
    if (!editing && end.getTime() <= Date.now()) {
      setError("Expiry must be in the future.");
      return;
    }
    if (items.length === 0) {
      setError("Add at least one product to the offer.");
      return;
    }
    if (items.some((item) => !item.title.trim() || parseDiscount(item.discount) === null)) {
      setError("Give each product an offer title and a whole-number discount from 1% to 90%.");
      return;
    }
    const input = {
      title: title.trim(),
      subtitle,
      startsAt: start.toISOString(),
      endsAt: end.toISOString(),
      enabled: editing?.enabled ?? true,
      items: items.map((item) => ({ productId: item.productId, title: item.title.trim(), discountPercent: Number(item.discount) })),
    };
    void run(async () => {
      const saved = editing ? await updateOffer(editing.campaignId, input, banner) : await createOffer(input, banner as File);
      resetForm();
      return `${saved.title} is saved (${statusStyles[saved.status].label.toLowerCase()}).`;
    }, "The offer could not be saved.");
  }

  function onToggle(campaign: OfferCampaign) {
    void run(async () => {
      const saved = await setOfferEnabled(campaign.campaignId, !campaign.enabled);
      if (editing?.campaignId === saved.campaignId) {
        setEditing(saved);
      }
      return `${saved.title} is ${saved.enabled ? "enabled" : "disabled"}.`;
    }, "The offer could not be updated.");
  }

  function onDelete(campaign: OfferCampaign) {
    setConfirmDelete(null);
    void run(async () => {
      await deleteOffer(campaign.campaignId);
      if (editing?.campaignId === campaign.campaignId) {
        resetForm();
      }
      return `${campaign.title} was deleted.`;
    }, "The offer could not be deleted.");
  }

  const preview = bannerPreview ?? (editing ? offerBannerUrl(editing.bannerId) : null);
  const liveCount = campaigns.filter((campaign) => campaign.status === "LIVE").length;

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="eyebrow">Catalog</p>
          <h1 className="mt-2 font-headline text-headline-lg text-navy">Special offers</h1>
          <p className="mt-2 max-w-2xl font-body text-body-lg text-muted">
            Upload a banner, pick the products to discount and choose when the offer runs. Discounted prices apply in the shop,
            cart and checkout while the offer is live.
          </p>
        </div>
        {loaded && isAdmin && (
          <span className="w-fit rounded-full bg-white px-3 py-1.5 font-label text-label-md text-navy shadow-card">
            {liveCount} live now
          </span>
        )}
      </header>

      {error && (
        <p ref={noticeRef} className="rounded-2xl border border-alert/20 bg-white px-4 py-3 font-body text-body-md text-alert" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p ref={noticeRef} className="rounded-2xl border border-secondary/20 bg-white px-4 py-3 font-body text-body-md text-secondary" role="status">
          {message}
        </p>
      )}
      {!isAdmin && loaded && <p className="card p-gutter-lg font-body text-body-md">Admin access is required to manage offers.</p>}
      {isAdmin && !loaded && <AdminTableSkeleton />}

      {isAdmin && loaded && (
        <>
          <form ref={formRef} onSubmit={onSubmit} className="grid scroll-mt-6 items-start gap-6 xl:grid-cols-2">
            <section className="flex flex-col gap-4 rounded-3xl border border-outline/70 bg-white p-4 shadow-card sm:p-6">
              <h2 className="font-headline text-headline-sm text-navy">{editing ? "Edit offer" : "New offer"}</h2>
              <label className="flex flex-col gap-1">
                <span className={labelClass}>Banner title</span>
                <input required maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} className={fieldClass} />
              </label>
              <label className="flex flex-col gap-1">
                <span className={labelClass}>Subtitle (optional)</span>
                <input
                  maxLength={240}
                  value={subtitle}
                  placeholder="Limited-time deals on your pantry favourites"
                  onChange={(event) => setSubtitle(event.target.value)}
                  className={fieldClass}
                />
              </label>
              <div className="flex flex-col gap-2">
                <label htmlFor="offer-banner" className={labelClass}>
                  Banner image
                </label>
                <div className="relative flex aspect-[16/6] items-center justify-center overflow-hidden rounded-2xl border border-dashed border-outline bg-[#fff7ef]">
                  {preview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={preview} alt="Banner preview" className="absolute inset-0 h-full w-full object-cover" />
                  ) : (
                    <span className="flex flex-col items-center gap-1 px-4 text-center font-body text-body-sm text-muted">
                      <span className="material-symbols-outlined text-3xl text-primary" aria-hidden="true">
                        add_photo_alternate
                      </span>
                      Your banner preview appears here
                    </span>
                  )}
                </div>
                <input
                  ref={fileInput}
                  id="offer-banner"
                  type="file"
                  accept={BANNER_TYPES.join(",")}
                  onChange={onBanner}
                  className="font-body text-body-sm text-on-surface file:mr-3 file:rounded-md file:border-0 file:bg-surface file:px-3 file:py-2 file:font-label file:text-label-md file:text-navy"
                />
                <p className="font-body text-body-sm text-muted">
                  JPEG, PNG or WebP up to 5 MB. A wide image such as 1600 × 600 works best. The title is shown over the left side.
                  {editing ? " Leave this empty to keep the current banner." : ""}
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1">
                  <span className={labelClass}>Starts</span>
                  <input
                    type="datetime-local"
                    required
                    value={startsAt}
                    onChange={(event) => setStartsAt(event.target.value)}
                    className={fieldClass}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className={labelClass}>Expires</span>
                  <input
                    type="datetime-local"
                    required
                    min={startsAt || undefined}
                    value={endsAt}
                    onChange={(event) => setEndsAt(event.target.value)}
                    className={fieldClass}
                  />
                </label>
              </div>
              <p className="font-body text-body-sm text-muted">Times use your device&apos;s time zone.</p>
            </section>

            <section className="flex flex-col gap-4 rounded-3xl border border-outline/70 bg-white p-4 shadow-card sm:p-6">
              <div>
                <h2 className="font-headline text-headline-sm text-navy">Product offers</h2>
                <p className="mt-1 font-body text-body-sm text-muted">
                  The first four products appear on the homepage. The discount applies to every pack size.
                </p>
              </div>
              {choices.length === 0 ? (
                <p className="rounded-2xl bg-surface px-4 py-5 font-body text-body-md text-muted">
                  Publish a priced product before creating an offer.
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  <label className="relative">
                    <span className="sr-only">Search products</span>
                    <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true">
                      search
                    </span>
                    <input
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                        }
                      }}
                      placeholder="Search products to add"
                      className={`${fieldClass} pl-11`}
                    />
                  </label>
                  <ul className="flex max-h-52 flex-col overflow-y-auto rounded-2xl border border-outline/70">
                    {matches.length === 0 && (
                      <li className="px-3 py-3 font-body text-body-sm text-muted">No more products match.</li>
                    )}
                    {matches.slice(0, 30).map((product) => (
                      <li key={product.productId} className="border-b border-outline/60 last:border-b-0">
                        <button
                          type="button"
                          onClick={() => addItem(product)}
                          className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-surface"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={productPhoto(product.name, product.imageUrl, categoryName.get(product.categoryId))}
                            alt=""
                            loading="lazy"
                            decoding="async"
                            className="h-9 w-9 shrink-0 rounded-lg object-cover"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-label text-label-md text-navy">{product.name}</span>
                            <span className="block font-body text-body-sm text-muted">
                              {categoryName.get(product.categoryId) ?? "Pantry"} · {formatCents(regularPrice(product) ?? 0)}
                            </span>
                          </span>
                          <span className="font-label text-label-md text-primary">Add</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  {matches.length > 30 && (
                    <p className="font-body text-body-sm text-muted">Showing 30 of {matches.length}. Search to narrow the list.</p>
                  )}
                </div>
              )}

              {items.length === 0 ? (
                <p className="rounded-2xl bg-surface px-4 py-4 font-body text-body-sm text-muted">No products added yet.</p>
              ) : (
                <ol className="flex flex-col gap-3">
                  {items.map((item, index) => {
                    const product = productById.get(item.productId);
                    const regular = product ? regularPrice(product) : null;
                    const percent = parseDiscount(item.discount);
                    const unavailable = !product || product.status !== "PUBLISHED" || regular === null;
                    return (
                      <li key={item.productId} className="rounded-2xl border border-outline/70 bg-[#fbfaf7] p-3">
                        <div className="flex items-start gap-3">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={productPhoto(product?.name ?? item.title, product?.imageUrl, product ? categoryName.get(product.categoryId) : null)}
                            alt=""
                            loading="lazy"
                            decoding="async"
                            className="h-12 w-12 shrink-0 rounded-lg object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-label text-label-lg text-navy">{product?.name ?? item.title}</p>
                            {unavailable ? (
                              <p className="font-body text-body-sm text-alert">This product is no longer available. Remove it to save.</p>
                            ) : (
                              <p className="font-body text-body-sm text-muted tabular-nums">
                                <span className="line-through">{formatCents(regular)}</span>{" "}
                                <span className="font-label text-label-md text-secondary">
                                  {percent === null ? "—" : formatCents(discounted(regular, percent))}
                                </span>
                                {product.variants.length > 1 ? " · lowest pack size" : ""}
                              </p>
                            )}
                          </div>
                          <div className="flex shrink-0">
                            <button type="button" disabled={index === 0} onClick={() => moveItem(index, -1)} aria-label="Move up" className="rounded-full p-1 text-muted hover:bg-white disabled:opacity-30">
                              <span className="material-symbols-outlined text-[1.15rem]" aria-hidden="true">arrow_upward</span>
                            </button>
                            <button type="button" disabled={index === items.length - 1} onClick={() => moveItem(index, 1)} aria-label="Move down" className="rounded-full p-1 text-muted hover:bg-white disabled:opacity-30">
                              <span className="material-symbols-outlined text-[1.15rem]" aria-hidden="true">arrow_downward</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setItems((current) => current.filter((entry) => entry.productId !== item.productId))}
                              aria-label={`Remove ${product?.name ?? item.title}`}
                              className="rounded-full p-1 text-muted hover:bg-white hover:text-alert"
                            >
                              <span className="material-symbols-outlined text-[1.15rem]" aria-hidden="true">close</span>
                            </button>
                          </div>
                        </div>
                        <div className="mt-3 grid grid-cols-[minmax(0,1fr)_6.5rem] gap-2">
                          <label className="flex flex-col gap-1">
                            <span className={labelClass}>Offer title</span>
                            <input
                              required
                              maxLength={120}
                              value={item.title}
                              onChange={(event) => patchItem(item.productId, { title: event.target.value })}
                              className={fieldClass}
                            />
                          </label>
                          <label className="flex flex-col gap-1">
                            <span className={labelClass}>Discount %</span>
                            <input
                              type="number"
                              required
                              min={1}
                              max={90}
                              step={1}
                              value={item.discount}
                              onChange={(event) => patchItem(item.productId, { discount: event.target.value })}
                              className={fieldClass}
                            />
                          </label>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}

              <div className="flex flex-wrap gap-3">
                <button type="submit" disabled={pending} className="btn-primary rounded-full">
                  {pending ? "Saving…" : editing ? "Save changes" : "Create offer"}
                </button>
                {editing && (
                  <button type="button" onClick={resetForm} className="btn-ghost rounded-full">
                    Cancel
                  </button>
                )}
              </div>
            </section>
          </form>

          <section className="flex flex-col gap-4">
            <div className="flex items-end justify-between gap-3">
              <h2 className="font-headline text-headline-sm text-navy">All offers</h2>
              <p className="font-body text-body-sm text-muted">{campaigns.length} total</p>
            </div>
            {campaigns.length === 0 ? (
              <p className="rounded-3xl border border-dashed border-outline bg-white px-5 py-8 text-center font-body text-body-md text-muted">
                No offers yet. The homepage Special Offers section stays hidden until one is live.
              </p>
            ) : (
              <ul className="grid gap-4 lg:grid-cols-2">
                {campaigns.map((campaign) => {
                  const status = statusStyles[campaign.status];
                  return (
                    <li key={campaign.campaignId} className="flex flex-col overflow-hidden rounded-3xl border border-outline/70 bg-white shadow-card">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={offerBannerUrl(campaign.bannerId)} alt="" loading="lazy" className="h-36 w-full object-cover" />
                      <div className="flex flex-1 flex-col gap-2 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <p className="min-w-0 font-headline text-title-md text-navy">{campaign.title}</p>
                          <span className={`shrink-0 rounded-full px-2 py-0.5 font-label text-label-sm ${status.tone}`}>{status.label}</span>
                        </div>
                        <p className="font-body text-body-sm text-muted">
                          {formatWhen(campaign.startsAt)} – {formatWhen(campaign.endsAt)}
                        </p>
                        <ul className="flex flex-wrap gap-1.5">
                          {campaign.items.map((item) => (
                            <li key={item.productId} className="rounded-full bg-surface px-2.5 py-1 font-body text-body-sm text-navy">
                              {item.title} · {item.discountPercent}% off
                            </li>
                          ))}
                        </ul>
                        <div className="mt-auto flex flex-wrap gap-2 pt-2">
                          <button type="button" disabled={pending} onClick={() => startEdit(campaign)} className="btn-ghost px-3 py-1.5 text-label-md">
                            Edit
                          </button>
                          {campaign.status !== "EXPIRED" && (
                            <button type="button" disabled={pending} onClick={() => onToggle(campaign)} className="btn-ghost px-3 py-1.5 text-label-md">
                              {campaign.enabled ? "Disable" : "Enable"}
                            </button>
                          )}
                          {confirmDelete === campaign.campaignId ? (
                            <>
                              <button
                                type="button"
                                disabled={pending}
                                onClick={() => onDelete(campaign)}
                                className="rounded-md bg-alert px-3 py-1.5 font-label text-label-md text-white"
                              >
                                Confirm delete
                              </button>
                              <button type="button" onClick={() => setConfirmDelete(null)} className="btn-ghost px-3 py-1.5 text-label-md">
                                Keep
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              disabled={pending}
                              onClick={() => setConfirmDelete(campaign.campaignId)}
                              className="btn-ghost px-3 py-1.5 text-label-md text-alert"
                            >
                              Delete
                            </button>
                          )}
                        </div>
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
