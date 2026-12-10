"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ApiError, changeCartQuantity, getCart, removeFromCart, type Cart } from "@/lib/api";
import { signInHref } from "@/lib/auth-redirect";
import { notifyCartChanged, onCartChanged, onOpenBasket } from "@/lib/cart-events";
import { formatCents } from "@/lib/money";
import { productPhoto } from "@/lib/product-images";
import { readSession } from "@/lib/session";
import { QtyStepper } from "@/components/ui/QtyStepper";

export function BasketDrawer() {
  const [open, setOpen] = useState(false);
  const [cart, setCart] = useState<Cart | null>(null);
  const [pending, setPending] = useState(false);

  const refresh = useCallback(async () => {
    if (!readSession()) {
      setCart(null);
      return;
    }
    try {
      setCart(await getCart());
    } catch {
      setCart(null);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const stopCart = onCartChanged(() => {
      void refresh();
    });
    const stopOpen = onOpenBasket(() => setOpen(true));
    return () => {
      stopCart();
      stopOpen();
    };
  }, [refresh]);

  useEffect(() => {
    if (!open) {
      return;
    }
    void refresh();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, refresh]);

  async function onQuantity(variantId: string, quantity: number) {
    if (quantity < 1) {
      return;
    }
    setPending(true);
    try {
      const next = await changeCartQuantity(variantId, quantity);
      setCart(next);
      notifyCartChanged();
    } catch {
      /* keep last cart */
    } finally {
      setPending(false);
    }
  }

  async function onRemove(variantId: string) {
    setPending(true);
    try {
      const next = await removeFromCart(variantId);
      setCart(next);
      notifyCartChanged();
    } catch {
      /* keep last cart */
    } finally {
      setPending(false);
    }
  }

  if (!open) {
    return null;
  }

  const items = cart?.items ?? [];

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button type="button" aria-label="Close basket" className="absolute inset-0 bg-ink/40" onClick={() => setOpen(false)} />
      <aside
        role="dialog"
        aria-labelledby="basket-title"
        className="relative flex h-full w-full max-w-md flex-col bg-surface-card shadow-drawer"
      >
        <div className="flex items-start justify-between px-6 pb-4 pt-6">
          <div>
            <p className="eyebrow">Your order</p>
            <h2 id="basket-title" className="mt-1 font-headline text-headline-md text-primary">
              Basket
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close basket"
            onClick={() => setOpen(false)}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-outline text-xl text-muted hover:border-primary hover:text-primary"
          >
            ×
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6">
          {!readSession() && (
            <p className="font-body text-body-md text-muted">
              Sign in to keep a basket.{" "}
              <Link href={signInHref("/cart")} className="text-primary underline" onClick={() => setOpen(false)}>
                Go to sign in
              </Link>
            </p>
          )}
          {readSession() && items.length === 0 && (
            <p className="font-body text-body-md text-muted">Your basket is empty. Add a few pantry staples to get started.</p>
          )}
          <ul className="flex flex-col">
            {items.map((item) => (
              <li key={item.variantId} className="flex gap-3 border-b border-outline/80 py-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={productPhoto(item.productName, item.imageUrl)}
                  alt=""
                  className="h-16 w-16 shrink-0 rounded-xl object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-title text-title-md">{item.productName}</p>
                      <p className="font-body text-body-sm text-muted">{item.label}</p>
                    </div>
                    <p className="font-label text-label-lg tabular-nums">
                      {item.lineTotalMinor == null ? "—" : formatCents(item.lineTotalMinor)}
                    </p>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <QtyStepper value={item.quantity} disabled={pending} onChange={(next) => void onQuantity(item.variantId, next)} />
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => void onRemove(item.variantId)}
                      className="font-label text-label-md text-muted hover:text-alert"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="border-t border-outline px-6 py-5">
          <div className="flex items-center justify-between">
            <span className="font-body text-body-md text-muted">Subtotal</span>
            <span className="font-headline text-headline-sm tabular-nums">{formatCents(cart?.subtotalMinor ?? 0)}</span>
          </div>
          <p className="mt-1 font-body text-body-sm text-muted">Taxes and delivery calculated at checkout.</p>
          <Link
            href={readSession() ? "/cart" : signInHref("/cart")}
            onClick={() => setOpen(false)}
            className="btn-primary mt-4 w-full"
          >
            {readSession() ? "Continue to checkout" : "Sign in to check out"}
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </aside>
    </div>
  );
}
