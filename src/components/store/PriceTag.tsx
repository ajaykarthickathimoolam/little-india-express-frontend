import type { VariantPrice } from "@/lib/api";
import { formatCents } from "@/lib/money";
import { isOnSale, salePercent } from "@/lib/sale-price";

export function PriceTag({
  price,
  size = "md",
}: {
  price?: VariantPrice;
  size?: "sm" | "md" | "lg";
}) {
  if (!price) {
    return <p className="font-headline text-title-md tabular-nums text-primary">Price soon</p>;
  }

  const sale = isOnSale(price);
  const amountClass =
    size === "lg"
      ? "font-headline text-headline-md tabular-nums text-primary"
      : size === "sm"
        ? "font-headline text-title-md tabular-nums text-primary"
        : "font-headline text-title-md tabular-nums text-primary sm:text-title-lg";

  return (
    <div className="flex flex-wrap items-baseline gap-2">
      <p className={amountClass}>{formatCents(price.amountMinor)}</p>
      {sale && price.compareAtMinor ? (
        <>
          <p className="font-body text-body-sm tabular-nums text-muted line-through">{formatCents(price.compareAtMinor)}</p>
          <span className="rounded-md bg-secondary px-1.5 py-0.5 font-label text-[10px] uppercase tracking-wider text-on-secondary sm:text-label-sm">
            {salePercent(price)}% off
          </span>
        </>
      ) : null}
    </div>
  );
}
