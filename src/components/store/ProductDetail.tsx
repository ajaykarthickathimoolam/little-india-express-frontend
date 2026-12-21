"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ApiError,
  addToCart,
  getAvailabilities,
  getPrices,
  listCategories,
  listProducts,
  type Product,
  type StockAvailability,
  type VariantPrice,
} from "@/lib/api";
import { currentPath, savePendingAdd, signInHref } from "@/lib/auth-redirect";
import { notifyCartChanged, openBasket } from "@/lib/cart-events";
import { formatCents } from "@/lib/money";
import { productPhoto } from "@/lib/product-images";
import { ComboFan } from "@/components/store/ComboFan";
import { PriceTag } from "@/components/store/PriceTag";
import { readSession } from "@/lib/session";
import { QtyStepper } from "@/components/ui/QtyStepper";
import { ProductDetailSkeleton } from "@/components/ui/Skeleton";

export function ProductDetail({ slug }: { slug: string }) {
  const router = useRouter();
  const [product, setProduct] = useState<Product | null>(null);
  const [category, setCategory] = useState("Pantry");
  const [prices, setPrices] = useState<Map<string, VariantPrice>>(new Map());
  const [stock, setStock] = useState<Map<string, StockAvailability>>(new Map());
  const [variantId, setVariantId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [products, categories] = await Promise.all([listProducts(), listCategories()]);
        const found = products.find((item) => item.slug === slug) ?? null;
        if (!found) {
          if (!cancelled) {
            setError("That product is not on the shelf.");
            setReady(true);
          }
          return;
        }
        const variantIds = found.variants.map((item) => item.variantId);
        const [nextPrices, nextStock] = await Promise.all([getPrices(variantIds), getAvailabilities(variantIds)]);
        if (cancelled) {
          return;
        }
        setProduct(found);
        setCategory(categories.find((item) => item.categoryId === found.categoryId)?.name ?? "Pantry");
        setPrices(new Map(nextPrices.map((price) => [price.variantId, price])));
        setStock(new Map(nextStock.map((item) => [item.variantId, item])));
        setVariantId(found.variants[0]?.variantId ?? "");
        setReady(true);
      } catch (caught) {
        if (!cancelled) {
          setError(caught instanceof ApiError ? caught.message : "The product could not be loaded.");
          setReady(true);
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const pack = product?.variants.find((item) => item.variantId === variantId) ?? product?.variants[0];
  const price = pack ? prices.get(pack.variantId) : undefined;
  const available = pack ? (stock.get(pack.variantId)?.availableQuantity ?? 0) : 0;
  const soldOut = !pack || available <= 0;

  async function add(buyNow: boolean) {
    if (!pack) {
      return;
    }
    if (!readSession()) {
      savePendingAdd({ variantId: pack.variantId, productName: product?.name ?? "Item", label: pack.label, returnTo: currentPath() });
      router.push(signInHref(buyNow ? "/checkout" : currentPath()));
      return;
    }
    setPending(true);
    setMessage(null);
    try {
      await addToCart(pack.variantId, quantity);
      notifyCartChanged();
      if (buyNow) {
        router.push("/checkout");
        return;
      }
      openBasket();
      setMessage(`${product?.name} (${pack.label}) was added to your cart.`);
    } catch (caught) {
      setMessage(caught instanceof ApiError ? caught.message : "Could not add that item.");
    } finally {
      setPending(false);
    }
  }

  if (!ready) {
    return <ProductDetailSkeleton />;
  }

  if (!product) {
    return (
      <section className="card p-8">
        <h1 className="font-headline text-headline-md text-navy">Product not found</h1>
        <p className="mt-3 font-body text-body-lg text-muted">{error ?? "That product is not on the shelf."}</p>
        <Link href="/groceries" className="btn-primary mt-6 inline-flex">
          Back to shop
        </Link>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <p className="font-body text-body-sm text-muted">
        <Link href="/" className="hover:text-primary">
          Home
        </Link>{" "}
        /{" "}
        <Link href="/groceries" className="hover:text-primary">
          Groceries
        </Link>{" "}
        / {product.name}
      </p>
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="card overflow-hidden">
          {(product.comboItems ?? []).length > 0 ? (
            <ComboFan items={product.comboItems!} size="detail" />
          ) : (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={productPhoto(product.name, product.imageUrl, category)}
                alt={product.name}
                className="h-[22rem] w-full object-cover sm:h-[28rem]"
              />
            </>
          )}
        </div>
        <div>
          <p className="eyebrow">{category}</p>
          <h1 className="mt-2 font-headline text-headline-lg text-navy">{product.name}</h1>
          <div className="mt-4">
            <PriceTag price={price} size="lg" />
          </div>
          <p className={`mt-2 font-label text-label-lg ${soldOut ? "text-alert" : "text-secondary"}`}>
            {soldOut ? "Out of stock" : "In Stock"}
          </p>
          {product.variants.length > 1 && (
            <label className="mt-5 flex max-w-xs flex-col gap-1">
              <span className="font-label text-label-md">Pack size</span>
              <select value={pack?.variantId ?? ""} onChange={(event) => setVariantId(event.target.value)} className="field">
                {product.variants.map((item) => (
                  <option key={item.variantId} value={item.variantId}>
                    {item.label}
                    {prices.get(item.variantId) ? ` · ${formatCents(prices.get(item.variantId)!.amountMinor)}` : ""}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="mt-5 flex items-center gap-3">
            <span className="font-label text-label-md">Quantity</span>
            <QtyStepper value={quantity} max={Math.max(available, 1)} disabled={soldOut} onChange={setQuantity} />
          </div>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <button type="button" disabled={soldOut || !price || pending} onClick={() => void add(false)} className="btn-primary sm:min-w-40">
              {pending ? "Adding…" : "Add to Cart"}
            </button>
            <button type="button" disabled={soldOut || !price || pending} onClick={() => void add(true)} className="btn-green sm:min-w-40">
              Buy Now
            </button>
          </div>
          {message && (
            <p className="mt-4 font-body text-body-md text-navy" role="status">
              {message}
            </p>
          )}
          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            <p className="flex items-center gap-2 font-body text-body-md text-muted">
              <span className="material-symbols-outlined text-secondary" aria-hidden="true">
                lock
              </span>
              Secure checkout
            </p>
            <p className="flex items-center gap-2 font-body text-body-md text-muted">
              <span className="material-symbols-outlined text-secondary" aria-hidden="true">
                local_shipping
              </span>
              Fast delivery
            </p>
          </div>
        </div>
      </div>
      <section className="card p-6">
        <h2 className="font-headline text-headline-sm text-navy">Product Details</h2>
        <p className="mt-3 max-w-3xl font-body text-body-lg text-muted">
          {product.description ?? "Pantry staple from Little India Express."}
        </p>
        {(product.comboItems ?? []).length > 0 && (
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {product.comboItems!.map((item) => (
              <li key={item.variantId} className="flex items-center gap-3 rounded-xl border border-outline bg-surface px-3 py-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={productPhoto(item.productName, item.imageUrl, item.categoryName)}
                  alt=""
                  className="h-14 w-14 rounded-lg object-cover"
                />
                <div>
                  <p className="font-headline text-title-md text-navy">{item.productName}</p>
                  <p className="font-body text-body-sm text-muted">
                    {item.quantity} × {item.label}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
