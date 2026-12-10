"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  ApiError,
  changeCartQuantity,
  checkCodEligibility,
  getCart,
  listAddresses,
  placeOrder,
  removeFromCart,
  type Cart,
  type CodEligibility,
  type CustomerAddress,
} from "@/lib/api";
import { QtyStepper } from "@/components/ui/QtyStepper";
import { signInHref } from "@/lib/auth-redirect";
import { notifyCartChanged } from "@/lib/cart-events";
import { formatCents } from "@/lib/money";
import { productPhoto } from "@/lib/product-images";
import { readSession } from "@/lib/session";

const issueLabel: Record<string, string> = {
  UNAVAILABLE: "No longer on sale",
  NO_PRICE: "Price missing",
  OUT_OF_STOCK: "Out of stock",
  NOT_ENOUGH_STOCK: "Not enough in stock",
};

export function CartPanel() {
  const router = useRouter();
  const [cart, setCart] = useState<Cart | null>(null);
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [addressId, setAddressId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"COD" | "ONLINE">("COD");
  const [cod, setCod] = useState<CodEligibility | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [authReady, setAuthReady] = useState(false);

  const selectedAddress = addresses.find((address) => address.addressId === addressId) ?? null;

  const load = useCallback(async () => {
    if (!readSession()) {
      setSignedIn(false);
      setCart(null);
      setAddresses([]);
      setAuthReady(true);
      return;
    }
    setSignedIn(true);
    setAuthReady(true);
    setError(null);
    try {
      const [nextCart, nextAddresses] = await Promise.all([getCart(), listAddresses()]);
      setCart(nextCart);
      setAddresses(nextAddresses);
      setAddressId((current) => current || nextAddresses[0]?.addressId || "");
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

  useEffect(() => {
    if (!cart || !selectedAddress || cart.items.length === 0) {
      setCod(null);
      return;
    }
    let cancelled = false;
    checkCodEligibility(cart.subtotalMinor, selectedAddress.region)
      .then((next) => {
        if (!cancelled) {
          setCod(next);
          if (!next.allowed) {
            setPaymentMethod((current) => (current === "COD" ? "ONLINE" : current));
          }
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCod(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [cart, selectedAddress]);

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
      notifyCartChanged();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not remove that item.");
    } finally {
      setPending(false);
    }
  }

  async function onCheckout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!addressId) {
      setError("Add a delivery address on the Account page first.");
      return;
    }
    if (paymentMethod === "COD" && cod && !cod.allowed) {
      setError(cod.reason || "Cash on delivery is not available for this order.");
      return;
    }
    setPending(true);
    setError(null);
    setMessage(null);
    try {
      const order = await placeOrder(addressId, crypto.randomUUID(), paymentMethod);
      setCart({ items: [], itemCount: 0, subtotalMinor: 0, currency: "USD", readyForCheckout: false });
      notifyCartChanged();
      setMessage(`Order ${order.orderNumber} is placed. Track it from Orders.`);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Checkout failed.");
      await load();
    } finally {
      setPending(false);
    }
  }

  if (!authReady || !signedIn) {
    return (
      <section className="card p-8">
        <p className="eyebrow">Checkout</p>
        <h1 className="mt-2 font-headline text-headline-md text-primary">Sign in to continue</h1>
        <p className="mt-3 font-body text-body-lg text-muted">Taking you to the sign-in page…</p>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <header>
        <p className="eyebrow">Checkout</p>
        <h1 className="mt-2 font-headline text-headline-lg text-primary">Your basket</h1>
        <p className="mt-2 max-w-prose font-body text-body-lg text-muted">
          Choose cash on delivery or pay online before placing the order.
        </p>
      </header>

      {error && (
        <p className="card px-4 py-3 font-body text-body-md" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="card px-4 py-3 font-body text-body-md" role="status">
          {message}{" "}
          <Link href="/orders" className="text-primary underline">
            View orders
          </Link>
        </p>
      )}

      {!cart && !error && <p className="font-body text-body-md text-muted">Loading your basket…</p>}

      {cart && cart.items.length === 0 && !message && (
        <section className="card p-8">
          <h2 className="font-headline text-headline-sm">Your basket is empty</h2>
          <p className="mt-2 font-body text-body-lg text-muted">
            Browse the <Link href="/groceries" className="text-primary underline">pantry</Link> to add a few staples.
          </p>
        </section>
      )}

      {cart && cart.items.length > 0 && (
        <>
          <ul className="card divide-y divide-outline overflow-hidden">
            {cart.items.map((item) => (
              <li key={item.variantId} className="flex gap-4 p-5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={productPhoto(item.productName, item.imageUrl)}
                  alt=""
                  className="h-20 w-20 shrink-0 rounded-xl object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-headline text-title-lg">{item.productName}</p>
                      <p className="font-body text-body-md text-muted">{item.label}</p>
                      {item.issue && (
                        <p className="mt-1 font-label text-label-md text-alert">{issueLabel[item.issue] ?? item.issue}</p>
                      )}
                    </div>
                    <p className="font-label text-title-md tabular-nums">
                      {item.lineTotalMinor == null ? "—" : formatCents(item.lineTotalMinor)}
                    </p>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-3">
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

          <form onSubmit={onCheckout} className="card p-6">
            <div className="flex flex-col gap-5">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="font-label text-label-md text-muted">Subtotal</p>
                  <p className="font-headline text-headline-sm tabular-nums">{formatCents(cart.subtotalMinor)}</p>
                </div>
                <label className="flex min-w-64 flex-col gap-1">
                  <span className="font-label text-label-md">Deliver to</span>
                  {addresses.length === 0 ? (
                    <span className="font-body text-body-md text-muted">
                      No address yet. Add one on the{" "}
                      <Link href="/account" className="text-primary underline">
                        Account
                      </Link>{" "}
                      page.
                    </span>
                  ) : (
                    <select
                      value={addressId}
                      onChange={(event) => setAddressId(event.target.value)}
                      className="field"
                    >
                      {addresses.map((address) => (
                        <option key={address.addressId} value={address.addressId}>
                          {address.line1}, {address.city} ({address.region})
                        </option>
                      ))}
                    </select>
                  )}
                </label>
              </div>

              <fieldset className="flex flex-col gap-2">
                <legend className="font-body text-label-md">Payment</legend>
                <label className="flex items-start gap-2 font-body text-body-md">
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="COD"
                    checked={paymentMethod === "COD"}
                    disabled={Boolean(cod && !cod.allowed)}
                    onChange={() => setPaymentMethod("COD")}
                    className="mt-1"
                  />
                  <span>
                    Cash on delivery
                    {cod && !cod.allowed && (
                      <span className="mt-1 block text-body-sm text-on-surface/70">{cod.reason}</span>
                    )}
                  </span>
                </label>
                <label className="flex items-start gap-2 font-body text-body-md">
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="ONLINE"
                    checked={paymentMethod === "ONLINE"}
                    onChange={() => setPaymentMethod("ONLINE")}
                    className="mt-1"
                  />
                  <span>
                    Pay online
                    <span className="mt-1 block text-body-sm text-on-surface/70">Local stub — authorized immediately, no real card charge.</span>
                  </span>
                </label>
              </fieldset>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={pending || !cart.readyForCheckout || addresses.length === 0}
                  className="btn-primary"
                >
                  {pending ? "Placing…" : "Place order"}
                  <span aria-hidden="true">→</span>
                </button>
              </div>
            </div>
            {!cart.readyForCheckout && (
              <p className="mt-3 font-body text-body-md text-on-surface/70">
                Fix the items marked above before checkout.
              </p>
            )}
          </form>
        </>
      )}
    </div>
  );
}
