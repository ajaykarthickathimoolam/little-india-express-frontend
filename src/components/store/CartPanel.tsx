"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ApiError, changeCartQuantity, getCart, listProductsByIds, removeCartItems, removeFromCart, type Cart, type ComboItem } from "@/lib/api";
import { QtyStepper } from "@/components/ui/QtyStepper";
import { signInHref } from "@/lib/auth-redirect";
import { notifyCartChanged } from "@/lib/cart-events";
import { formatCents } from "@/lib/money";
import { isOnSale } from "@/lib/sale-price";
import { readSession } from "@/lib/session";
import { CartLinePhoto, comboItemsByProduct } from "@/components/store/CartLinePhoto";
import { PaymentOptions } from "@/components/store/PaymentOptions";
import { CartSkeleton } from "@/components/ui/Skeleton";

const issueLabel: Record<string, string> = {
  UNAVAILABLE: "No longer on sale",
  NO_PRICE: "Price missing",
  OUT_OF_STOCK: "Out of stock",
  NOT_ENOUGH_STOCK: "Not enough in stock",
};

export function CartPanel() {
  const router = useRouter();
  const [cart, setCart] = useState<Cart | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [comboItems, setComboItems] = useState<Map<string, ComboItem[]>>(new Map());

  const load = useCallback(async () => {
    if (!readSession()) {
      setSignedIn(false);
      setCart(null);
      setAuthReady(true);
      return;
    }
    setSignedIn(true);
    setAuthReady(true);
    setError(null);
    try {
      const next = await getCart();
      const products = await listProductsByIds(next.items.map((item) => item.productId).filter((id): id is string => Boolean(id)));
      setCart(next);
      setComboItems(comboItemsByProduct(products));
      setSelected((current) => new Set([...current].filter((id) => next.items.some((item) => item.variantId === id))));
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "The cart could not be loaded.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (authReady && !signedIn) {
      router.replace(signInHref("/cart"));
    }
  }, [authReady, router, signedIn]);

  async function onQuantity(variantId: string, quantity: number) {
    setPending(true);
    setError(null);
    try {
      const next = await changeCartQuantity(variantId, quantity);
      setCart(next);
      notifyCartChanged();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not update that item.");
    } finally {
      setPending(false);
    }
  }

  async function onRemove(variantId: string) {
    setPending(true);
    setError(null);
    try {
      const next = await removeFromCart(variantId);
      setCart(next);
      setSelected((current) => {
        const copy = new Set(current);
        copy.delete(variantId);
        return copy;
      });
      notifyCartChanged();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not remove that item.");
    } finally {
      setPending(false);
    }
  }

  async function onRemoveSelected() {
    if (selected.size === 0) {
      return;
    }
    setPending(true);
    setError(null);
    try {
      const next = await removeCartItems([...selected]);
      setCart(next);
      setSelected(new Set());
      notifyCartChanged();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not remove the selected items.");
      await load();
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

  if (!authReady) {
    return <CartSkeleton />;
  }

  if (!signedIn) {
    return <CartSkeleton />;
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1.4fr_0.8fr]">
      <div className="flex flex-col gap-6">
        <header>
          <h1 className="font-headline text-headline-lg text-navy">
            Your Shopping Cart{cart ? ` (${cart.itemCount} ${cart.itemCount === 1 ? "item" : "items"})` : ""}
          </h1>
        </header>

        {error && (
          <p className="card px-4 py-3 font-body text-body-md" role="alert">
            {error}
          </p>
        )}
        {!cart && !error && <CartSkeleton />}
        {cart && cart.items.length === 0 && (
          <section className="card p-8">
            <h2 className="font-headline text-headline-sm">Your cart is empty</h2>
            <p className="mt-2 font-body text-body-lg text-muted">
              Browse the{" "}
              <Link href="/groceries" className="text-primary underline">
                pantry
              </Link>{" "}
              to add a few staples.
            </p>
          </section>
        )}
        {cart && cart.items.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 font-label text-label-md text-navy">
              <input
                type="checkbox"
                checked={selected.size === cart.items.length}
                onChange={() =>
                  setSelected(selected.size === cart.items.length ? new Set() : new Set(cart.items.map((item) => item.variantId)))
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
        {cart && cart.items.length > 0 && (
          <ul className="card divide-y divide-outline overflow-hidden">
            {cart.items.map((item) => {
              const packs = item.productId ? comboItems.get(item.productId) : undefined;
              return (
              <li key={item.variantId} className="flex gap-4 p-5">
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
                  className="h-20 w-24 shrink-0 rounded-md"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-headline text-title-lg">{item.productName}</p>
                      <p className="font-body text-body-md text-muted">{item.label}</p>
                      {packs && packs.length > 0 && (
                        <p className="mt-1 font-body text-body-sm text-muted">
                          {packs.map((pack) => `${pack.quantity} × ${pack.productName} (${pack.label})`).join(" · ")}
                        </p>
                      )}
                      {item.issue && (
                        <p className="mt-1 font-label text-label-md text-alert">{issueLabel[item.issue] ?? item.issue}</p>
                      )}
                    </div>
                    <div className="text-right">
                      <p className="font-label text-title-md tabular-nums">
                        {item.lineTotalMinor == null ? "—" : formatCents(item.lineTotalMinor)}
                      </p>
                      {item.unitPriceMinor != null && isOnSale({ amountMinor: item.unitPriceMinor, compareAtMinor: item.compareAtMinor }) && item.compareAtMinor ? (
                        <p className="font-body text-body-sm tabular-nums text-muted line-through">
                          {formatCents(item.compareAtMinor * item.quantity)}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-3">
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
        )}
        <Link href="/groceries" className="font-label text-label-md text-primary hover:underline">
          ← Continue Shopping
        </Link>
      </div>

      {cart && cart.items.length > 0 && (
        <aside className="card h-fit p-6">
          <h2 className="font-headline text-headline-sm text-navy">Order summary</h2>
          <div className="mt-4 flex items-center justify-between font-body text-body-md">
            <span className="text-muted">Subtotal</span>
            <span className="tabular-nums">{formatCents(cart.subtotalMinor)}</span>
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-outline pt-4 font-headline text-title-lg">
            <span>Total</span>
            <span className="tabular-nums text-primary">{formatCents(cart.subtotalMinor)}</span>
          </div>
          <p className="mt-2 font-body text-body-sm text-muted">Delivery is confirmed when you place the order.</p>
          <Link
            href="/checkout"
            className={`btn-primary mt-5 w-full ${!cart.readyForCheckout ? "pointer-events-none opacity-50" : ""}`}
            aria-disabled={!cart.readyForCheckout}
          >
            Proceed to Checkout
          </Link>
          {!cart.readyForCheckout && (
            <p className="mt-3 font-body text-body-md text-muted">Fix the items marked above before checkout.</p>
          )}
          <PaymentOptions />
        </aside>
      )}
    </div>
  );
}
