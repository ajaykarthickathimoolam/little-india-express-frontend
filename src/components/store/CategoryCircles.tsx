"use client";

import Link from "next/link";
import type { Category } from "@/lib/api";
import { categoryPhoto } from "@/lib/product-images";
import { Skeleton } from "@/components/ui/Skeleton";

export function CategoryCircles({
  categories,
  ready = true,
  selected = null,
  onSelect,
  showAll = false,
  viewAllHref = "/categories",
  layout = "row",
}: {
  categories: Category[];
  ready?: boolean;
  selected?: string | null;
  onSelect?: (slug: string | null) => void;
  showAll?: boolean;
  viewAllHref?: string;
  layout?: "row" | "stack";
}) {
  const listClass =
    layout === "stack" ? "flex flex-col gap-2" : "flex min-w-0 max-w-full gap-4 overflow-x-auto pb-2";

  function circleClass(active: boolean) {
    return `flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border bg-surface ${
      active ? "border-primary ring-2 ring-primary/30" : "border-outline"
    }`;
  }

  function itemClass() {
    return layout === "stack"
      ? "flex items-center gap-3 rounded-lg px-1 py-1 text-left hover:bg-surface"
      : "flex w-[4.75rem] shrink-0 flex-col items-center gap-2";
  }

  function labelClass(active: boolean) {
    return `max-w-[5.5rem] text-center font-label text-label-md ${active ? "text-primary" : "text-navy"}`;
  }

  return (
    <nav aria-label="Shop by category" className={listClass}>
      {!ready &&
        Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className={`flex shrink-0 items-center gap-2 ${layout === "stack" ? "" : "w-[4.75rem] flex-col"}`}>
            <Skeleton className="h-16 w-16 rounded-full" />
            {layout === "row" && <Skeleton className="h-3 w-14" />}
          </div>
        ))}
      {ready && showAll && (
        <CircleControl
          label="All"
          active={selected === null}
          layout={layout}
          dataCategory="all"
          onSelect={onSelect ? () => onSelect(null) : undefined}
          href={onSelect ? undefined : "/groceries"}
          circleClass={circleClass(selected === null)}
          itemClass={itemClass()}
          labelClass={labelClass(selected === null)}
          icon="shopping_basket"
        />
      )}
      {ready &&
        categories.map((category) => {
          const active = selected === category.slug;
          return (
            <CircleControl
              key={category.categoryId}
              label={category.name}
              active={active}
              layout={layout}
              dataCategory={category.slug}
              onSelect={onSelect ? () => onSelect(category.slug) : undefined}
              href={onSelect ? undefined : `/groceries?category=${encodeURIComponent(category.slug)}`}
              circleClass={circleClass(active)}
              itemClass={itemClass()}
              labelClass={labelClass(active)}
              photo={categoryPhoto(category.name)}
            />
          );
        })}
      {ready && (
        <Link href={viewAllHref} className={itemClass()}>
          <span className={circleClass(false)}>
            <span className="material-symbols-outlined text-navy" aria-hidden="true">
              grid_view
            </span>
          </span>
          <span className={labelClass(false)}>View All</span>
        </Link>
      )}
    </nav>
  );
}

function CircleControl({
  label,
  active,
  dataCategory,
  onSelect,
  href,
  circleClass,
  itemClass,
  labelClass,
  photo,
  icon,
}: {
  label: string;
  active: boolean;
  layout: "row" | "stack";
  dataCategory: string;
  onSelect?: () => void;
  href?: string;
  circleClass: string;
  itemClass: string;
  labelClass: string;
  photo?: string;
  icon?: string;
}) {
  const content = (
    <>
      <span className={circleClass}>
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt="" className="h-full w-full object-cover" />
        ) : (
          <span className="material-symbols-outlined text-navy" aria-hidden="true">
            {icon ?? "shopping_basket"}
          </span>
        )}
      </span>
      <span className={labelClass}>{label}</span>
    </>
  );

  if (href) {
    return (
      <Link href={href} className={itemClass} aria-current={active ? "page" : undefined}>
        {content}
      </Link>
    );
  }

  return (
    <button type="button" data-category={dataCategory} onClick={onSelect} className={itemClass} aria-pressed={active}>
      {content}
    </button>
  );
}
