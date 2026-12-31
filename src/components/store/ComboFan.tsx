"use client";

import type { ComboItem } from "@/lib/api";
import { productPhoto } from "@/lib/product-images";

type ComboFanProps = {
  items: ComboItem[];
  size?: "thumb" | "card" | "detail";
};

export function ComboFan({ items, size = "card" }: ComboFanProps) {
  const count = items.length;
  const detail = size === "detail";
  const thumb = size === "thumb";
  const spread = detail ? (count > 3 ? 46 : 58) : thumb ? (count > 2 ? 12 : 14) : count > 3 ? 24 : 30;
  const lift = detail ? 10 : thumb ? 2 : 5;
  const tilt = detail ? 9 : thumb ? 10 : 12;

  return (
    <div
      className={`relative flex h-full w-full items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_top,#fff7ef,transparent_55%),linear-gradient(#f6f7fb,#eef1f7)] ${
        detail ? "min-h-[22rem] sm:min-h-[28rem]" : ""
      }`}
      role="img"
      aria-label={items.map((item) => `${item.quantity} × ${item.productName} (${item.label})`).join(", ")}
    >
      {items.map((item, index) => {
        const offset = index - (count - 1) / 2;
        const rotate = offset * tilt;
        const x = offset * spread;
        const y = Math.abs(offset) * lift;
        return (
          <article
            key={item.variantId}
            className={`absolute overflow-hidden border border-white bg-white shadow-[0_10px_24px_rgba(11,31,74,0.16)] ${
              detail
                ? "h-[15.5rem] w-[10.5rem] rounded-xl sm:h-[19rem] sm:w-[12.5rem]"
                : thumb
                  ? "h-[3.6rem] w-[2.5rem] rounded-md"
                  : "h-[5.8rem] w-[4.1rem] rounded-xl sm:h-[8.6rem] sm:w-[6rem]"
            }`}
            style={{
              transform: `translate(${x}px, ${y}px) rotate(${rotate}deg)`,
              zIndex: index + 1,
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={productPhoto(item.productName, item.imageUrl, item.categoryName, detail ? "full" : "thumb")}
              alt=""
              loading="lazy"
              decoding="async"
              className={`w-full object-cover ${detail ? "h-[11.2rem] sm:h-[14.2rem]" : "h-full"}`}
            />
            {detail && (
              <div className="flex flex-col gap-0.5 px-2.5 py-2">
                <p className="line-clamp-2 font-headline text-sm text-navy sm:text-title-md">{item.productName}</p>
                <p className="truncate font-body text-body-sm text-muted">
                  {item.quantity} × {item.label}
                </p>
              </div>
            )}
            {!detail && item.quantity > 1 && (
              <span className="absolute right-1 top-1 rounded-full bg-navy px-1.5 py-0.5 font-label text-[9px] text-white">
                ×{item.quantity}
              </span>
            )}
          </article>
        );
      })}
    </div>
  );
}
