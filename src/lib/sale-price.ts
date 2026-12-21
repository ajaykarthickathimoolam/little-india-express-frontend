import type { Product, VariantPrice } from "@/lib/api";

export function isOnSale(price?: Pick<VariantPrice, "amountMinor" | "compareAtMinor"> | null) {
  return Boolean(price?.compareAtMinor && price.compareAtMinor > price.amountMinor);
}

export function salePercent(price: Pick<VariantPrice, "amountMinor" | "compareAtMinor">) {
  if (!isOnSale(price) || !price.compareAtMinor) {
    return 0;
  }
  return Math.round(((price.compareAtMinor - price.amountMinor) / price.compareAtMinor) * 100);
}

export function productOnSale(product: Product, prices: Map<string, VariantPrice>) {
  return product.variants.some((variant) => isOnSale(prices.get(variant.variantId)));
}
