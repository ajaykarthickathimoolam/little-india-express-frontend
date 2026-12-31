"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { listCategories, type Category } from "@/lib/api";
import { categoryPhoto } from "@/lib/product-images";
import { CategoryGridSkeleton } from "@/components/ui/Skeleton";

export function CategoriesBrowse() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    listCategories()
      .then((nextCategories) => {
        if (cancelled) {
          return;
        }
        setCategories(nextCategories);
      })
      .catch(() => {
        if (!cancelled) {
          setError("Categories could not be loaded.");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setReady(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="flex flex-col gap-8">
      <header className="px-4 py-4 text-center sm:py-6">
        <h1 className="font-headline text-headline-lg text-navy">Shop by Category</h1>
        <p className="mt-2 font-body text-body-lg text-muted">Find everything you need</p>
      </header>

      {error && (
        <p className="card px-4 py-3 font-body text-body-md" role="alert">
          {error}
        </p>
      )}
      {!ready && !error && <CategoryGridSkeleton count={8} />}

      {ready && (
        <ul className="grid grid-cols-2 gap-6 sm:grid-cols-3 md:grid-cols-4">
          {categories.map((category) => {
            const count = category.productCount ?? 0;
            return (
              <li key={category.categoryId}>
                <Link
                  href={`/groceries?category=${encodeURIComponent(category.slug)}`}
                  className="flex flex-col items-center gap-3 text-center"
                >
                  <span className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border border-outline bg-surface shadow-soft transition hover:border-primary">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={categoryPhoto(category.name)} alt="" className="h-full w-full object-cover" />
                  </span>
                  <span>
                    <span className="block font-headline text-title-md text-navy">{category.name}</span>
                    <span className="mt-1 block font-body text-body-sm text-muted">
                      {count} {count === 1 ? "product" : "products"}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
