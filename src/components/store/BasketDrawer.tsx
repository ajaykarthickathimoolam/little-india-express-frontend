"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { changeCartQuantity, getCart, listProductsByIds, removeCartItems, removeFromCart, type Cart, type ComboItem } from "@/lib/api";
import { signInHref } from "@/lib/auth-redirect";
import { notifyCartChanged, onCartChanged, onOpenBasket } from "@/lib/cart-events";
import { formatCents } from "@/lib/money";
import { readSession } from "@/lib/session";
import { QtyStepper } from "@/components/ui/QtyStepper";
import { CartLinePhoto, comboItemsByProduct } from "@/components/store/CartLinePhoto";
import { DrawerSkeleton } from "@/components/ui/Skeleton";

export function BasketDrawer() {
  const [open, setOpen] = useState(false);
  const [cart, setCart] = useState<Cart | null>(null);
  const [pending, setPending] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [comboItems, setComboItems] = useState<Map<string, ComboItem[]>>(new Map());

  const refresh = useCallback(async () => {
    if (!readSession()) {
      setCart(null);
      return;
    }
    try {
      const next = await getCart();
      const products = await listProductsByIds(next.items.map((item) => item.productId).filter((id): id is string => Boolean(id)));
      setCart(next);
      setComboItems(comboItemsByProduct(products));
      setSelected((current) => new Set([...current].filter((id) => next.items.some((item) => item.variantId === id))));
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
      setSelected((current) => {
        const copy = new Set(current);
        copy.delete(variantId);
        return copy;
      });
      notifyCartChanged();
    } catch {
      /* keep last cart */
    } finally {
      setPending(false);
    }
  }

  async function onRemoveSelected() {
    if (selected.size === 0) {
      return;
    }
    setPending(true);
    try {
      const next = await removeCartItems([...selected]);
      setCart(next);
      setSelected(new Set());
      notifyCartChanged();
    } catch {
      await refresh();
    } finally {
      setPending(false);
    }
  }

  function toggleSelected(variantId: string) {
    setSelected((current) => {
      const copy = new Set(current);
      if (copy.has(variantId)) {
        copy.delete(variantId);
      } else {
        copy.add(variantId);
      }
      return copy;
    });
  }

  if (!open) {
    return null;
  }

  const items = cart?.items ?? [];

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button type="button" aria-label="Close cart" className="absolute inset-0 bg-navy/40" onClick={() => setOpen(false)} />
      <aside
        role="dialog"
        aria-labelledby="basket-title"
        className="relative flex h-full w-full max-w-md flex-col bg-white shadow-drawer"
      >
        <div className="flex items-start justify-between px-6 pb-4 pt-6">
          <div>
            <p className="eyebrow">Your order</p>
            <h2 id="basket-title" className="mt-1 font-headline text-headline-md text-navy">
              Shopping Cart
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close cart"
            onClick={() => setOpen(false)}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-outline text-xl text-muted hover:border-primary hover:text-primary"
          >
            ×
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6">
          {!readSession() && (
            <p className="font-body text-body-md text-muted">
              Sign in to keep a cart.{" "}
              <Link href={signInHref("/cart")} className="text-primary underline" onClick={() => setOpen(false)}>
                Go to sign in
              </Link>
            </p>
          )}
          {readSession() && !cart && <DrawerSkeleton />}
          {readSession() && cart && items.length === 0 && (
            <p className="font-body text-body-md text-muted">Your cart is empty. Add a few pantry staples to get started.</p>
          )}
          {readSession() && cart && items.length > 0 && (
            <div className="mb-2 flex items-center justify-between gap-3">
              <label className="flex items-center gap-2 font-label text-label-md text-navy">
                <input
                  type="checkbox"
                  checked={selected.size === items.length}
                  onChange={() =>
                    setSelected(selected.size === items.length ? new Set() : new Set(items.map((item) => item.variantId)))
                  }
                />
                Select all
              </label>
              <button
                type="button"
                disabled={pending || selected.size === 0}
                onClick={() => void onRemoveSelected()}
                className="font-label text-label-md text-alert hover:underline disabled:cursor-not-allowed disabled:opacity-40"
              >
                Remove selected{selected.size > 0 ? ` (${selected.size})` : ""}
              </button>
            </div>
          )}
          <ul className="flex flex-col">
            {items.map((item) => {
              const packs = item.productId ? comboItems.get(item.productId) : undefined;
              return (
              <li key={item.variantId} className="flex gap-3 border-b border-outline py-4">
                <label className="flex shrink-0 items-start pt-1">
                  <span className="sr-only">Select {item.productName}</span>
                  <input
                    type="checkbox"
                    checked={selected.has(item.variantId)}
                    onChange={() => toggleSelected(item.variantId)}
                  />
                </label>
                <CartLinePhoto
                  name={item.productName}
                  imageUrl={item.imageUrl}
                  comboItems={packs}
                  className="h-16 w-20 shrink-0 rounded-md"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-title text-title-md">{item.productName}</p>
                      <p className="font-body text-body-sm text-muted">{item.label}</p>
                      {packs && packs.length > 0 && (
                        <p className="mt-1 font-body text-body-sm text-muted">
                          {packs.map((pack) => `${pack.quantity} × ${pack.productName}`).join(" · ")}
                        </p>
                      )}
                    </div>
                    <div className="text-right">
                      <p className="font-label text-label-lg tabular-nums">
                        {item.lineTotalMinor == null ? "—" : formatCents(item.lineTotalMinor)}
                      </p>
                      {item.unitPriceMinor != null && item.compareAtMinor && item.compareAtMinor > item.unitPriceMinor ? (
                        <p className="font-body text-body-sm tabular-nums text-muted line-through">
                          {formatCents(item.compareAtMinor * item.quantity)}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <QtyStepper value={item.quantity} disabled={pending} onChange={(next) => void onQuantity(item.variantId, next)} />
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => void onRemove(item.variantId)}
                      className="font-label text-label-md text-alert hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </li>
              );
            })}
          </ul>
        </div>

        <div className="border-t border-outline px-6 py-5">
          <div className="flex items-center justify-between">
            <span className="font-body text-body-md text-muted">Subtotal</span>
            <span className="font-headline text-headline-sm tabular-nums">{formatCents(cart?.subtotalMinor ?? 0)}</span>
          </div>
          <p className="mt-1 font-body text-body-sm text-muted">Delivery is confirmed at checkout.</p>
          <Link
            href={readSession() ? "/cart" : signInHref("/cart")}
            onClick={() => setOpen(false)}
            className="btn-primary mt-4 w-full"
          >
            {readSession() ? "View cart" : "Sign in to check out"}
          </Link>
        </div>
      </aside>
    </div>
  );
}
