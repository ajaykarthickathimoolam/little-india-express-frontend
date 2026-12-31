"use client";

import Link from "next/link";
import { useState } from "react";
import type { Product, StockAvailability, VariantPrice } from "@/lib/api";
import { formatCents } from "@/lib/money";
import { productPhoto } from "@/lib/product-images";
import { ComboFan } from "@/components/store/ComboFan";
import { PriceTag } from "@/components/store/PriceTag";

export function ProductCard({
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
  const comboItems = product.comboItems ?? [];

  return (
    <li className="card flex flex-col overflow-hidden">
      <Link href={`/groceries/${product.slug}`} className={`relative block bg-surface ${comboItems.length > 0 ? "h-32 sm:h-48" : "h-28 sm:h-44"}`}>
        {comboItems.length > 0 ? (
          <ComboFan items={comboItems} size="card" />
        ) : (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={productPhoto(product.name, product.imageUrl, category)}
              alt={product.name}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover"
            />
          </>
        )}
        {soldOut && (
          <span className="absolute left-2 top-2 rounded-md bg-navy px-2 py-1 font-label text-label-sm uppercase tracking-wider text-white sm:left-3 sm:top-3">
            Sold out
          </span>
        )}
        {low && (
          <span className="absolute left-2 top-2 rounded-md bg-primary px-2 py-1 font-label text-label-sm uppercase tracking-wider text-white sm:left-3 sm:top-3">
            Only {available} left
          </span>
        )}
      </Link>
      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <p className="truncate font-label text-[10px] uppercase tracking-[0.08em] text-muted sm:text-label-md">{category}</p>
        <Link href={`/groceries/${product.slug}`} className="mt-1 line-clamp-2 font-headline text-sm text-navy hover:text-primary sm:text-title-lg">
          {product.name}
        </Link>
        {comboItems.length > 0 && (
          <p className="mt-1 line-clamp-3 font-body text-[11px] leading-4 text-muted sm:text-body-sm">
            {comboItems.map((item) => `${item.quantity} × ${item.productName} (${item.label})`).join(" · ")}
          </p>
        )}
        {product.variants.length > 1 ? (
          <label className="mt-2 flex flex-col gap-1 sm:mt-3">
            <span className="sr-only">Pack size</span>
            <select
              value={pack?.variantId ?? ""}
              onChange={(event) => setVariantId(event.target.value)}
              className="field py-2 text-body-sm sm:text-body-md"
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
          <p className="mt-1 font-body text-body-sm text-muted sm:mt-2 sm:text-body-md">{pack?.label ?? "Coming soon"}</p>
        )}
        <div className="mt-auto flex flex-col gap-2 pt-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:pt-4">
          <PriceTag price={price} />
          <button
            type="button"
            disabled={soldOut || !price || adding === pack?.variantId}
            onClick={() => pack && onAdd(pack.variantId, product.name, pack.label)}
            className={`w-full rounded-md px-3 py-2 font-label text-label-md sm:w-auto ${
              soldOut ? "bg-outline text-on-surface" : "bg-primary text-on-primary hover:bg-primary-hover disabled:opacity-50"
            }`}
          >
            {soldOut ? "Unavailable" : adding === pack?.variantId ? "Adding…" : "Add to Cart"}
          </button>
        </div>
      </div>
    </li>
  );
}
