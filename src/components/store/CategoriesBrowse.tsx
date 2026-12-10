"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { listCategories, listProducts, type Category } from "@/lib/api";
import { productPhoto } from "@/lib/product-images";

const blurbs: { match: RegExp; text: string }[] = [
  { match: /rice|grain/i, text: "Basmati, sona masoori, and everyday cooking rice." },
  { match: /lentil|dal/i, text: "Toor, moong, and the dals you cook all week." },
  { match: /spice|masala/i, text: "Whole spices, chili, and blends for home cooking." },
  { match: /dairy|paneer/i, text: "Fresh paneer and cooling-cabinet staples." },
  { match: /pickle|snack/i, text: "Achar, peanuts, and something crunchy on the side." },
  { match: /tea|drink|chai/i, text: "Masala chai and pantry drinks." },
];

function blurbFor(name: string) {
  return blurbs.find((item) => item.match.test(name))?.text ?? "Handpicked favorites from this aisle.";
}

export function CategoriesBrowse() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [counts, setCounts] = useState<Map<string, number>>(new Map());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([listCategories(), listProducts()])
      .then(([nextCategories, products]) => {
        if (cancelled) {
          return;
        }
        setCategories(nextCategories);
        const nextCounts = new Map<string, number>();
        for (const product of products) {
          nextCounts.set(product.categoryId, (nextCounts.get(product.categoryId) ?? 0) + 1);
        }
        setCounts(nextCounts);
      })
      .catch(() => {
        if (!cancelled) {
          setError("Categories could not be loaded.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="flex flex-col gap-8">
      <header>
        <p className="eyebrow">The aisles</p>
        <h1 className="mt-2 font-headline text-headline-lg text-primary">Shop by category</h1>
        <p className="mt-2 max-w-prose font-body text-body-lg text-muted">
          Pick an aisle first. Shop is the full shelf — this page is the map of the store.
        </p>
      </header>

      {error && (
        <p className="card px-4 py-3 font-body text-body-md" role="alert">
          {error}
        </p>
      )}
      {categories.length === 0 && !error && <p className="font-body text-body-md text-muted">Loading aisles…</p>}

      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((category) => {
          const count = counts.get(category.categoryId) ?? 0;
          return (
            <li key={category.categoryId}>
              <Link
                href={`/groceries?category=${encodeURIComponent(category.slug)}`}
                className="card group flex h-full flex-col overflow-hidden transition hover:border-primary"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={productPhoto(category.name, null, category.name)}
                  alt=""
                  className="h-44 w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                />
                <div className="flex flex-1 flex-col gap-2 p-5">
                  <p className="font-label text-label-sm uppercase tracking-[0.14em] text-gold">Aisle</p>
                  <h2 className="font-headline text-headline-sm">{category.name}</h2>
                  <p className="font-body text-body-md text-muted">{blurbFor(category.name)}</p>
                  <p className="mt-auto pt-3 font-label text-label-md text-primary">
                    {count} {count === 1 ? "product" : "products"}
                    <span aria-hidden="true"> →</span>
                  </p>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
