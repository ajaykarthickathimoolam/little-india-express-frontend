"use client";

import { FormEvent, useEffect, useState } from "react";
import { ApiError, createCategory, listCategories, type Category } from "@/lib/api";
import { ListSkeleton } from "@/components/ui/Skeleton";

const fieldClass = "field";

export function CategoryAdmin() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    listCategories()
      .then(setCategories)
      .catch(() => setError("Categories could not be loaded."))
      .finally(() => setLoaded(true));
  }, []);

  function onCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const name = String(new FormData(form).get("name"));
    setPending(true);
    setError(null);
    createCategory(name)
      .then((created) => {
        setCategories((current) => [...current, created].sort((a, b) => a.name.localeCompare(b.name)));
        form.reset();
      })
      .catch((caught: unknown) => setError(caught instanceof ApiError ? caught.message : "The category could not be saved."))
      .finally(() => setPending(false));
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header>
        <h1 className="font-headline text-headline-lg text-on-surface">Categories</h1>
        <p className="mt-2 max-w-prose font-body text-body-lg text-on-surface/80">
          Shelves shoppers filter by on the groceries page. Every product belongs to one category.
        </p>
      </header>
      <form onSubmit={onCreate} className="flex flex-wrap items-end gap-gutter-md card p-gutter-lg">
        <label className="flex min-w-64 flex-1 flex-col gap-1">
          <span className="font-body text-label-md">Category name</span>
          <input name="name" required maxLength={80} placeholder="Rice and grains" className={fieldClass} />
        </label>
        <button type="submit" disabled={pending} className="btn-primary">
          Add category
        </button>
      </form>
      {error && (
        <p className="card p-gutter-md font-body text-body-md" role="alert">
          {error}
        </p>
      )}
      {!loaded ? (
        <ListSkeleton />
      ) : categories.length === 0 ? (
        <p className="font-body text-body-md text-on-surface/80">No categories yet.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {categories.map((category) => (
            <li key={category.categoryId} className="flex items-center justify-between card px-gutter-lg py-gutter-md">
              <span className="font-headline text-title-md">{category.name}</span>
              <span className="font-mono text-mono-sm text-on-surface/70">{category.slug}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
