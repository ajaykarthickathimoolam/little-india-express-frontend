"use client";

import type { ComboItem } from "@/lib/api";
import { productPhoto } from "@/lib/product-images";
import { ComboFan } from "@/components/store/ComboFan";

export function CartLinePhoto({
  name,
  imageUrl,
  comboItems,
  className,
}: {
  name: string;
  imageUrl: string | null;
  comboItems?: ComboItem[];
  className: string;
}) {
  if (comboItems && comboItems.length > 0) {
    return (
      <div className={`${className} overflow-hidden rounded-md`}>
        <ComboFan items={comboItems} size="thumb" />
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={productPhoto(name, imageUrl)} alt="" loading="lazy" decoding="async" className={`${className} object-cover`} />
  );
}

export function comboItemsByProduct(products: { productId: string; comboItems?: ComboItem[] }[]) {
  return new Map(products.map((product) => [product.productId, product.comboItems ?? []]));
}
