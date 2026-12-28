"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { listActiveOffers, offerBannerUrl, type Category, type OfferCampaign, type OfferItem, type Product } from "@/lib/api";
import { formatCents } from "@/lib/money";
import { productPhoto } from "@/lib/product-images";
import { ComboFan } from "@/components/store/ComboFan";

const MAX_CARDS = 4;
const MAX_TIMER = 2_147_000_000;

function endsOn(value: string) {
  return new Date(value).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export function SpecialOffers({ products, categories }: { products: Product[]; categories: Category[] }) {
  const [campaigns, setCampaigns] = useState<OfferCampaign[]>([]);

  useEffect(() => {
    let cancelled = false;
    listActiveOffers()
      .then((next) => {
        if (!cancelled) {
          setCampaigns(next);
        }
      })
      .catch(() => {
        // Offers are optional; the rest of the homepage still works without them.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (campaigns.length === 0) {
      return;
    }
    const soonest = Math.min(...campaigns.map((campaign) => new Date(campaign.endsAt).getTime()));
    const wait = Math.min(Math.max(soonest - Date.now(), 0) + 500, MAX_TIMER);
    const timer = window.setTimeout(() => {
      const now = Date.now();
      setCampaigns((current) => current.filter((campaign) => new Date(campaign.endsAt).getTime() > now));
    }, wait);
    return () => window.clearTimeout(timer);
  }, [campaigns]);

  const live = [...campaigns].sort((a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime());
  const featured = live[0];
  const allItems = live.flatMap((campaign) => campaign.items);
  if (!featured || allItems.length === 0) {
    return null;
  }
  const cards = allItems.slice(0, MAX_CARDS);
  const best = Math.max(...allItems.map((item) => item.discountPercent));
  const productById = new Map(products.map((product) => [product.productId, product]));
  const categoryName = new Map(categories.map((category) => [category.categoryId, category.name]));

  return (
    <section id="special-offers" aria-labelledby="special-offers-heading" className="scroll-mt-24 bg-[linear-gradient(180deg,#fff1e0_0%,#ffffff_45%,#eef7ec_100%)]">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-8 sm:gap-7 sm:px-8 sm:py-12">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-label text-label-sm uppercase tracking-[0.18em] text-navy">Limited-time deals</p>
            <h2 id="special-offers-heading" className="mt-1 font-display text-[30px] font-bold leading-tight tracking-tight text-navy sm:text-[40px]">
              Special Offers
            </h2>
            <span className="mt-2 flex h-1.5 w-28 overflow-hidden rounded-full ring-1 ring-navy/10" aria-hidden="true">
              <span className="flex-1 bg-saffron" />
              <span className="flex-1 bg-white" />
              <span className="flex-1 bg-india-green" />
            </span>
          </div>
          <Link href="/offers" className="font-label text-label-lg text-navy underline decoration-saffron decoration-2 underline-offset-4 hover:decoration-india-green">
            View all offers →
          </Link>
        </div>

        <div className="relative overflow-hidden rounded-2xl bg-saffron shadow-card sm:rounded-3xl">
          <div className="flex h-2" aria-hidden="true">
            <span className="flex-1 bg-saffron" />
            <span className="flex-1 bg-white" />
            <span className="flex-1 bg-india-green" />
          </div>
          <div className="relative flex flex-col md:min-h-[340px] md:flex-row md:items-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={offerBannerUrl(featured.bannerId)}
              alt=""
              className="h-44 w-full object-cover sm:h-60 md:absolute md:inset-0 md:h-full"
            />
            <div
              className="pointer-events-none absolute inset-0 hidden md:block md:bg-[linear-gradient(90deg,#ffb35c_0%,#ffc98a_40%,rgba(255,214,160,0.92)_54%,rgba(255,214,160,0)_76%)]"
              aria-hidden="true"
            />
            <div className="relative flex flex-col gap-3 bg-[linear-gradient(135deg,#ffb35c_0%,#ffd9a8_70%,#fff4e6_100%)] px-5 py-6 md:max-w-[58%] md:bg-none md:px-10 md:py-10">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-white px-3 py-1 font-label text-label-sm uppercase tracking-[0.14em] text-navy shadow-soft">
                  Mega Sale
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-3 py-1 font-label text-label-md text-navy">
                  <span className="material-symbols-outlined text-[1rem]" aria-hidden="true">
                    schedule
                  </span>
                  Ends {endsOn(featured.endsAt)}
                </span>
              </div>
              <h3 className="break-words font-display text-[26px] font-bold leading-[1.1] tracking-tight text-navy sm:text-[36px] lg:text-[44px]">
                {featured.title}
              </h3>
              <p className="max-w-md font-body text-body-md text-navy sm:text-body-lg">
                {featured.subtitle || "Big savings on everyday Indian groceries, for a limited time only."}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-3">
                <span className="inline-flex items-baseline gap-1.5 rounded-xl border-2 border-white bg-white px-4 py-2 text-navy shadow-soft ring-2 ring-india-green">
                  <span className="font-label text-label-md uppercase">Up to</span>
                  <span className="font-display text-[26px] font-bold leading-none sm:text-[32px]">{best}%</span>
                  <span className="font-label text-label-md uppercase">off</span>
                </span>
                <Link
                  href="/offers"
                  className="inline-flex items-center justify-center gap-2 rounded-md bg-navy px-6 py-3 font-label text-label-lg text-white transition hover:bg-navy-deep"
                >
                  Shop Now
                  <span aria-hidden="true">→</span>
                </Link>
              </div>
            </div>
          </div>
        </div>

        <ul className={`grid grid-cols-2 gap-3 sm:gap-5 ${cards.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4"}`}>
          {cards.map((item) => (
            <OfferCard
              key={item.productId}
              item={item}
              product={productById.get(item.productId)}
              category={item.categoryId ? categoryName.get(item.categoryId) : undefined}
            />
          ))}
        </ul>
      </div>
    </section>
  );
}

function OfferCard({ item, product, category }: { item: OfferItem; product?: Product; category?: string }) {
  const href = `/groceries/${item.slug}`;
  const comboItems = product?.comboItems ?? [];
  const pack = product?.variants.find((variant) => variant.variantId === item.variantId);

  return (
    <li className="group flex flex-col overflow-hidden rounded-xl border border-saffron/40 bg-white shadow-card transition hover:-translate-y-0.5 hover:shadow-lg motion-reduce:transition-none motion-reduce:hover:translate-y-0">
      <Link href={href} tabIndex={-1} aria-hidden="true" className="relative block h-32 overflow-hidden bg-[#fff6ea] sm:h-48">
        {comboItems.length > 0 ? (
          <ComboFan items={comboItems} size="card" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={productPhoto(item.productName, item.imageUrl, category)}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105 motion-reduce:transition-none"
          />
        )}
        <span className="absolute left-2 top-2 rounded-lg bg-saffron px-2 py-1 font-display text-sm font-bold text-navy shadow-soft sm:left-3 sm:top-3 sm:px-3 sm:text-lg">
          {item.discountPercent}% OFF
        </span>
      </Link>
      <span className="h-1 bg-india-green" aria-hidden="true" />
      <div className="flex flex-1 flex-col p-3 text-navy sm:p-4">
        <h3 className="line-clamp-2 font-headline text-sm font-bold leading-5 sm:text-title-lg">
          <Link href={href} className="hover:underline">
            {item.title}
          </Link>
        </h3>
        <p className="mt-1 line-clamp-2 font-body text-body-sm text-navy/75">
          {item.title !== item.productName ? item.productName : category ?? "Pantry"}
          {pack ? ` · ${pack.label}` : ""}
        </p>
        {item.offerMinor != null && item.regularMinor != null && (
          <p className="mt-2 flex flex-wrap items-baseline gap-x-2 tabular-nums">
            <span className="font-headline text-title-md sm:text-headline-sm">{formatCents(item.offerMinor)}</span>
            <span className="font-body text-body-sm text-navy/60 line-through sm:text-body-md">{formatCents(item.regularMinor)}</span>
          </p>
        )}
        <div className="mt-auto pt-3">
          <Link
            href={href}
            aria-label={`Shop Now: ${item.title}`}
            className="flex w-full items-center justify-center gap-1.5 rounded-md bg-saffron px-3 py-2 font-label text-label-md text-navy transition hover:bg-[#ffb35c] sm:py-2.5 sm:text-label-lg"
          >
            Shop Now
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </li>
  );
}
