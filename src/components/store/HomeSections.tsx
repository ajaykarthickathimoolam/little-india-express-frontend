"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ApiError,
  addToCart,
  getAvailabilities,
  getPrices,
  listCategories,
  listProductNames,
  listProducts,
  type Category,
  type Product,
  type StockAvailability,
  type VariantPrice,
} from "@/lib/api";
import { currentPath, savePendingAdd, signInHref } from "@/lib/auth-redirect";
import { notifyCartChanged, openBasket } from "@/lib/cart-events";
import { readSession } from "@/lib/session";
import { productOnSale } from "@/lib/sale-price";
import { brandsInCatalogue, isComboCategory } from "@/lib/store-merch";
import { CategoryCircles } from "@/components/store/CategoryCircles";
import { ProductCard } from "@/components/store/ProductCard";
import { SpecialOffers } from "@/components/store/SpecialOffers";
import { HomePageWaves } from "@/components/ui/FlagWaves";
import { CategoryGridSkeleton, ProductGridSkeleton } from "@/components/ui/Skeleton";
import { useRouter } from "next/navigation";

export function HomeSections() {
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [comboProducts, setComboProducts] = useState<Product[]>([]);
  const [brands, setBrands] = useState<string[]>([]);
  const [prices, setPrices] = useState<Map<string, VariantPrice>>(new Map());
  const [stock, setStock] = useState<Map<string, StockAvailability>>(new Map());
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [nextCategories, featuredPage, names] = await Promise.all([
          listCategories(),
          listProducts({ size: 48 }),
          listProductNames(),
        ]);
        const comboSlug = nextCategories.find(isComboCategory)?.slug;
        const comboPage = comboSlug ? await listProducts({ category: comboSlug, size: 24 }) : { items: [] as Product[] };
        const nextProducts = [...featuredPage.items, ...comboPage.items];
        const variantIds = nextProducts.flatMap((product) => product.variants.map((item) => item.variantId));
        const [nextPrices, nextStock] = await Promise.all([getPrices(variantIds), getAvailabilities(variantIds)]);
        if (cancelled) {
          return;
        }
        setCategories(nextCategories);
        setProducts(featuredPage.items);
        setComboProducts(comboPage.items);
        setBrands(brandsInCatalogue(names));
        setPrices(new Map(nextPrices.map((price) => [price.variantId, price])));
        setStock(new Map(nextStock.map((item) => [item.variantId, item])));
      } catch (caught) {
        if (!cancelled) {
          setError(caught instanceof ApiError ? caught.message : "The store could not be reached.");
        }
      } finally {
        if (!cancelled) {
          setReady(true);
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const categoryName = new Map(categories.map((category) => [category.categoryId, category.name]));
  const featured = useMemo(() => {
    const sale = products.filter((product) => productOnSale(product, prices));
    const rest = products.filter((product) => !productOnSale(product, prices));
    return [...sale, ...rest].slice(0, 8);
  }, [products, prices]);
  const comboSlug = categories.find(isComboCategory)?.slug;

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

  return (
    <div className="flex flex-col">
      <SpecialOffers categories={categories} />
      <section className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-8 sm:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Shop by category</p>
            <h2 className="mt-2 font-headline text-headline-lg text-navy">Find your aisle</h2>
          </div>
          <Link href="/categories" className="font-label text-label-md text-primary hover:underline">
            View all
          </Link>
        </div>
        {error && (
          <p className="card px-4 py-3 font-body text-body-md" role="alert">
            {error}
          </p>
        )}
        {!ready && !error && <CategoryGridSkeleton />}
        {ready && <CategoryCircles categories={categories} ready={ready} />}
      </section>

      <section className="relative overflow-hidden bg-[#f6f7f4]">
        <HomePageWaves />
        <div className="relative z-[1] mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 pb-12 pt-8 sm:px-8 sm:pb-16 sm:pt-10">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="eyebrow text-white [text-shadow:0_1px_2px_rgba(120,52,8,0.35)]">From the pantry</p>
              <h2 className="mt-2 font-headline text-headline-lg text-navy">Best deals for you</h2>
            </div>
            <Link href="/groceries" className="font-label text-label-md text-primary hover:underline">
              Shop all
            </Link>
          </div>
          {message && (
            <p className="card px-4 py-3 font-body text-body-md" role="status">
              {message}
            </p>
          )}
          {!ready && !error && <ProductGridSkeleton count={8} />}
          {ready && (
            <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
              {featured.map((product) => (
                <ProductCard
                  key={product.productId}
                  product={product}
                  category={categoryName.get(product.categoryId) ?? "Pantry"}
                  prices={prices}
                  stock={stock}
                  adding={adding}
                  onAdd={onAdd}
                />
              ))}
            </ul>
          )}
        </div>
      </section>

      <section id="combos" className="mx-auto flex w-full max-w-6xl scroll-mt-24 flex-col gap-6 px-4 py-10 sm:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Combo offers</p>
            <h2 className="mt-2 font-headline text-headline-lg text-navy">Save more with combo deals</h2>
          </div>
          {comboSlug && (
            <Link href={`/groceries?category=${encodeURIComponent(comboSlug)}`} className="font-label text-label-md text-primary hover:underline">
              Shop combos
            </Link>
          )}
        </div>
        {!ready && !error && <ProductGridSkeleton count={4} />}
        {ready && comboProducts.length === 0 && (
          <p className="card p-6 font-body text-body-md text-muted">
            Combo packs appear here once the store publishes them in a Combo category.
          </p>
        )}
        {ready && comboProducts.length > 0 && (
          <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {comboProducts.map((product) => (
              <ProductCard
                key={product.productId}
                product={product}
                category={categoryName.get(product.categoryId) ?? "Combo"}
                prices={prices}
                stock={stock}
                adding={adding}
                onAdd={onAdd}
              />
            ))}
          </ul>
        )}
      </section>

      <section className="mx-auto grid w-full max-w-6xl gap-4 px-4 pb-10 sm:grid-cols-2 sm:px-8 lg:grid-cols-4">
        <PromoTile
          eyebrow="Combo offers"
          title="Save more with combo deals"
          body="Shop published combo packs from the pantry."
          href={comboSlug ? `/groceries?category=${encodeURIComponent(comboSlug)}` : "#combos"}
          cta="Shop combos"
          image="/images/pickle.jpg"
          tone="bg-[#eef7ee]"
        />
        <PromoTile
          eyebrow="Daily essentials"
          title="Big savings on everyday staples"
          body="See current offer prices on rice, dal, and masala."
          href="/offers"
          cta="Shop offers"
          image="/images/offers-banner.jpg"
          tone="bg-[#fff6e8]"
        />
        <PromoTile
          eyebrow="Monthly"
          title="Stock the month’s pantry"
          body="Rice, dal, and masala for everyday cooking."
          href="/groceries"
          cta="Explore now"
          image="/images/product-rice.jpg"
          tone="bg-[#eef3fb]"
        />
        <PromoTile
          eyebrow="Free delivery"
          title="Neighbourhood delivery included"
          body="No separate delivery charge is added at checkout."
          href="/faqs"
          cta="Shop now"
          image="/images/about-shopper.jpg"
          tone="bg-[#fdeee8]"
        />
      </section>

      <section className="border-y border-outline bg-white/80">
        <div className="mx-auto grid max-w-6xl gap-4 px-4 py-6 sm:grid-cols-2 sm:px-8 lg:grid-cols-4">
          {[
            { icon: "local_shipping", title: "Free Delivery", body: "Neighbourhood delivery on every order." },
            { icon: "payments", title: "Cash or Online", body: "Pay cash on delivery or with the online option." },
            { icon: "verified", title: "Quality Products", body: "Trusted Indian brands and everyday staples." },
            { icon: "support_agent", title: "Order Support", body: "Track your order from packing to the door." },
          ].map((item) => (
            <div key={item.title} className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-primary shadow-soft">
                <span className="material-symbols-outlined" aria-hidden="true">
                  {item.icon}
                </span>
              </span>
              <div>
                <p className="font-headline text-title-md text-navy">{item.title}</p>
                <p className="mt-1 font-body text-body-sm text-muted">{item.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {ready && brands.length > 0 && (
        <section className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-10 sm:px-8">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="eyebrow">Trusted names</p>
              <h2 className="mt-2 font-headline text-headline-lg text-navy">Top brands</h2>
            </div>
            <Link href="/groceries" className="font-label text-label-md text-primary hover:underline">
              View all brands
            </Link>
          </div>
          <ul className="flex flex-wrap gap-3">
            {brands.map((brand) => (
              <li key={brand}>
                <Link
                  href={`/groceries?q=${encodeURIComponent(brand)}`}
                  className="card inline-flex min-w-24 items-center justify-center px-5 py-4 font-headline text-title-md text-navy hover:border-primary"
                >
                  {brand}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function PromoTile({
  eyebrow,
  title,
  body,
  href,
  cta,
  image,
  tone,
}: {
  eyebrow: string;
  title: string;
  body: string;
  href: string;
  cta: string;
  image: string;
  tone: string;
}) {
  return (
    <Link href={href} className={`card flex min-h-44 overflow-hidden ${tone}`}>
      <div className="flex flex-1 flex-col p-4">
        <p className="font-label text-label-sm uppercase tracking-[0.14em] text-primary">{eyebrow}</p>
        <h3 className="mt-2 font-headline text-title-lg text-navy">{title}</h3>
        <p className="mt-2 font-body text-body-sm text-muted">{body}</p>
        <span className="mt-auto pt-4 font-label text-label-md text-primary">{cta} →</span>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={image} alt="" className="hidden w-28 object-cover sm:block" />
    </Link>
  );
}
