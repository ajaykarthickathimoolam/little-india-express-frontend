"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { listActiveOffers, listProductsByIds, offerBannerUrl, type Category, type OfferCampaign, type OfferItem, type Product } from "@/lib/api";
import { formatCents } from "@/lib/money";
import { productPhoto } from "@/lib/product-images";
import { ComboFan } from "@/components/store/ComboFan";

const MAX_CARDS = 4;
const MAX_TIMER = 2_147_000_000;
const AUTOPLAY_MS = 3000;

function endsOn(value: string) {
  return new Date(value).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export function SpecialOffers({ categories }: { categories: Category[] }) {
  const [campaigns, setCampaigns] = useState<OfferCampaign[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);
  const indexRef = useRef(0);
  const liveCountRef = useRef(0);
  const reduceMotionRef = useRef(false);
  const dragRef = useRef<{ startX: number; moved: boolean } | null>(null);

  useEffect(() => {
    let cancelled = false;
    listActiveOffers()
      .then(async (next) => {
        if (cancelled) {
          return;
        }
        setCampaigns(next);
        const ids = next.flatMap((campaign) => campaign.items.map((item) => item.productId));
        const nextProducts = await listProductsByIds(ids);
        if (!cancelled) {
          setProducts(nextProducts);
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

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduceMotion(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  const live = [...campaigns]
    .filter((campaign) => campaign.items.length > 0)
    .sort((a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime());

  liveCountRef.current = live.length;
  reduceMotionRef.current = reduceMotion;

  useEffect(() => {
    setIndex((current) => (live.length === 0 ? 0 : current % live.length));
  }, [live.length]);

  useEffect(() => {
    indexRef.current = index;
  }, [index]);

  function go(next: number) {
    const track = trackRef.current;
    const slide = slideRefs.current[next];
    if (!track || !slide || liveCountRef.current === 0) {
      return;
    }
    const left = slide.offsetLeft - track.offsetLeft - (track.clientWidth - slide.offsetWidth) / 2;
    track.scrollTo({ left, behavior: reduceMotionRef.current ? "auto" : "smooth" });
  }

  function paint() {
    const track = trackRef.current;
    if (!track) {
      return;
    }
    const mid = track.getBoundingClientRect().left + track.clientWidth / 2;
    let nearest = indexRef.current;
    slideRefs.current.forEach((slide, slideIndex) => {
      if (!slide) {
        return;
      }
      const rect = slide.getBoundingClientRect();
      const dist = Math.min(Math.abs(rect.left + rect.width / 2 - mid) / rect.width, 1);
      slide.style.transform = `scale(${1 - dist * 0.12})`;
      slide.style.opacity = String(1 - dist * 0.4);
      if (dist < 0.5) {
        nearest = slideIndex;
      }
    });
    if (nearest !== indexRef.current) {
      indexRef.current = nearest;
      setIndex(nearest);
    }
  }

  useEffect(() => {
    if (live.length < 2) {
      return;
    }
    paint();
    const onResize = () => paint();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
    // Paint the snap track after the live slides mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live.length]);

  useEffect(() => {
    if (live.length < 2 || paused || reduceMotion) {
      return;
    }
    const timer = window.setInterval(() => {
      go((indexRef.current + 1) % liveCountRef.current);
    }, AUTOPLAY_MS);
    return () => window.clearInterval(timer);
    // Autoplay uses refs so the interval always sees the latest track.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live.length, paused, reduceMotion]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track || live.length < 2) {
      return;
    }

    const onPointerDown = (event: PointerEvent) => {
      setPaused(true);
      if (event.pointerType === "mouse") {
        dragRef.current = { startX: event.clientX, moved: false };
        track.classList.add("is-dragging");
      }
    };

    const onPointerMove = (event: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) {
        return;
      }
      const dx = event.clientX - drag.startX;
      if (Math.abs(dx) > 4) {
        drag.moved = true;
        track.scrollLeft -= event.movementX;
      }
    };

    const onPointerUp = (event: PointerEvent) => {
      const drag = dragRef.current;
      track.classList.remove("is-dragging");
      if (drag) {
        const dx = event.clientX - drag.startX;
        if (Math.abs(dx) > 40) {
          go(Math.max(0, Math.min(liveCountRef.current - 1, indexRef.current - Math.sign(dx))));
        } else if (drag.moved) {
          go(indexRef.current);
        }
        dragRef.current = null;
      }
      setPaused(false);
    };

    track.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    track.addEventListener("pointercancel", onPointerUp);
    track.addEventListener("scroll", paint, { passive: true });
    return () => {
      track.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      track.removeEventListener("pointercancel", onPointerUp);
      track.removeEventListener("scroll", paint);
    };
    // Drag and snap follow the current live slides.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live.length]);

  if (live.length === 0) {
    return null;
  }

  const active = live[Math.min(index, live.length - 1)];
  const cards = active.items.slice(0, MAX_CARDS);
  const productById = new Map(products.map((product) => [product.productId, product]));
  const categoryName = new Map(categories.map((category) => [category.categoryId, category.name]));
  const many = live.length > 1;

  return (
    <section id="special-offers" aria-labelledby="special-offers-heading" className="scroll-mt-24 overflow-x-clip bg-[linear-gradient(180deg,#fff1e0_0%,#ffffff_45%,#eef7ec_100%)]">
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

        <div
          className="relative"
          role={many ? "region" : undefined}
          aria-roledescription={many ? "carousel" : undefined}
          aria-label={many ? "Special offer banners" : undefined}
        >
          {many ? (
            <>
              <div ref={trackRef} className="offer-snap-track">
                {live.map((campaign, slide) => (
                  <div
                    key={campaign.campaignId}
                    ref={(node) => {
                      slideRefs.current[slide] = node;
                    }}
                    className="offer-snap-slide"
                  >
                    <OfferBanner campaign={campaign} />
                  </div>
                ))}
              </div>
              <div className="mt-1 flex items-center justify-center gap-1.5" role="tablist" aria-label="Offer banners">
                {live.map((campaign, slide) => (
                  <button
                    key={campaign.campaignId}
                    type="button"
                    role="tab"
                    aria-selected={slide === index}
                    aria-label={`Show ${campaign.title}`}
                    onClick={() => go(slide)}
                    className={`h-2 rounded-full transition-[width] duration-300 ${
                      slide === index ? "w-6 bg-navy" : "w-2 bg-navy/30 hover:bg-navy/50"
                    }`}
                  />
                ))}
              </div>
              <p className="sr-only" aria-live="polite">
                {active.title}
              </p>
            </>
          ) : (
            <OfferBanner campaign={active} />
          )}
        </div>

        <ul className={`grid grid-cols-2 gap-3 sm:gap-5 ${cards.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4"}`}>
          {cards.map((item) => (
            <OfferCard
              key={`${active.campaignId}-${item.productId}`}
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

function OfferBanner({ campaign }: { campaign: OfferCampaign }) {
  const best = Math.max(...campaign.items.map((item) => item.discountPercent));

  return (
    <article className="relative overflow-hidden rounded-[18px] bg-navy shadow-card" aria-labelledby={`offer-${campaign.campaignId}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={offerBannerUrl(campaign.bannerId)}
        alt={campaign.title}
        className="block h-auto w-full"
        draggable={false}
      />
      <div className="flex flex-wrap items-end justify-between gap-3 bg-navy px-4 py-3 text-white sm:px-5">
        <div className="min-w-0">
          <p className="font-label text-label-sm uppercase tracking-[0.14em] text-saffron">
            Up to {best}% off · Ends {endsOn(campaign.endsAt)}
          </p>
          <h3 id={`offer-${campaign.campaignId}`} className="mt-1 truncate font-display text-[20px] font-bold leading-tight sm:text-[26px]">
            {campaign.title}
          </h3>
          <p className="mt-0.5 truncate font-body text-body-sm text-white/80 sm:text-body-md">
            {campaign.subtitle || "Big savings on everyday Indian groceries, for a limited time only."}
          </p>
        </div>
        <Link
          href="/offers"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-md bg-saffron px-4 py-2 font-label text-label-md text-navy transition hover:bg-[#ffb35c] sm:px-5 sm:text-label-lg"
        >
          Shop Now
          <span aria-hidden="true">→</span>
        </Link>
      </div>
    </article>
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
