"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  ApiError,
  checkCodEligibility,
  getCart,
  listAddresses,
  listProductsByIds,
  placeOrder,
  type Cart,
  type CodEligibility,
  type ComboItem,
  type CustomerAddress,
} from "@/lib/api";
import { signInHref } from "@/lib/auth-redirect";
import { notifyCartChanged } from "@/lib/cart-events";
import { formatCents } from "@/lib/money";
import { readSession } from "@/lib/session";
import { newUuid } from "@/lib/uuid";
import { CartLinePhoto, comboItemsByProduct } from "@/components/store/CartLinePhoto";
import { PaymentOptions } from "@/components/store/PaymentOptions";
import { CheckoutSkeleton } from "@/components/ui/Skeleton";

type Step = "delivery" | "payment" | "review";

export function CheckoutPanel() {
  const router = useRouter();
  const [cart, setCart] = useState<Cart | null>(null);
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [addressId, setAddressId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"COD" | "ONLINE">("COD");
  const [cod, setCod] = useState<CodEligibility | null>(null);
  const [step, setStep] = useState<Step>("delivery");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [comboItems, setComboItems] = useState<Map<string, ComboItem[]>>(new Map());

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
      const products = await listProductsByIds(nextCart.items.map((item) => item.productId).filter((id): id is string => Boolean(id)));
      setCart(nextCart);
      setAddresses(nextAddresses);
      setComboItems(comboItemsByProduct(products));
      setAddressId((current) => current || nextAddresses[0]?.addressId || "");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Checkout could not be loaded.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (authReady && !signedIn) {
      router.replace(signInHref("/checkout"));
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

  async function onPlaceOrder() {
    if (!addressId) {
      setError("Add a delivery address on the Account page first.");
      setStep("delivery");
      return;
    }
    if (paymentMethod === "COD" && cod && !cod.allowed) {
      setError(cod.reason || "Cash on delivery is not available for this order.");
      setStep("payment");
      return;
    }
    setPending(true);
    setError(null);
    try {
      const order = await placeOrder(addressId, newUuid(), paymentMethod);
      notifyCartChanged();
      router.push(`/orders/${order.orderId}/confirmation`);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Checkout failed.");
      await load();
    } finally {
      setPending(false);
    }
  }

  if (!authReady || (signedIn && !cart && !error)) {
    return <CheckoutSkeleton />;
  }

  if (!signedIn) {
    return <CheckoutSkeleton />;
  }

  if (cart && cart.items.length === 0) {
    return (
      <section className="card p-8">
        <h1 className="font-headline text-headline-md text-navy">Your cart is empty</h1>
        <Link href="/groceries" className="btn-primary mt-6 inline-flex">
          Continue shopping
        </Link>
      </section>
    );
  }

  const steps: { id: Step; label: string }[] = [
    { id: "delivery", label: "Delivery" },
    { id: "payment", label: "Payment" },
    { id: "review", label: "Review" },
  ];

  return (
    <div className="flex flex-col gap-8">
      <ol className="flex flex-wrap items-center gap-3">
        {steps.map((item, index) => {
          const active = item.id === step;
          const done = steps.findIndex((entry) => entry.id === step) > index;
          return (
            <li key={item.id} className="flex items-center gap-3">
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-full font-label text-label-md ${
                  active || done ? "bg-primary text-on-primary" : "bg-surface text-muted"
                }`}
              >
                {index + 1}
              </span>
              <span className={`font-label text-label-lg ${active ? "text-navy" : "text-muted"}`}>{item.label}</span>
              {index < steps.length - 1 && <span className="hidden h-px w-10 bg-outline sm:block" />}
            </li>
          );
        })}
      </ol>

      {error && (
        <p className="card px-4 py-3 font-body text-body-md" role="alert">
          {error}
        </p>
      )}

      <div className="grid gap-8 lg:grid-cols-[1.3fr_0.7fr]">
        <section className="card p-6">
          {step === "delivery" && (
            <div className="flex flex-col gap-4">
              <h1 className="font-headline text-headline-md text-navy">Delivery Address</h1>
              {addresses.length === 0 ? (
                <p className="font-body text-body-md text-muted">
                  No address yet. Add one on the{" "}
                  <Link href="/account" className="text-primary underline">
                    Account
                  </Link>{" "}
                  page.
                </p>
              ) : (
                <ul className="flex flex-col gap-3">
                  {addresses.map((address) => (
                    <li key={address.addressId}>
                      <label className="flex cursor-pointer items-start gap-3 rounded-md border border-outline p-4 hover:border-primary">
                        <input
                          type="radio"
                          name="address"
                          checked={addressId === address.addressId}
                          onChange={() => setAddressId(address.addressId)}
                          className="mt-1"
                        />
                        <span className="font-body text-body-md">
                          {address.line1}
                          {address.line2 ? `, ${address.line2}` : ""}
                          <span className="mt-1 block text-muted">
                            {address.city}, {address.region} {address.postalCode}
                          </span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
              <Link href="/account" className="font-label text-label-md text-primary hover:underline">
                Add New Address
              </Link>
              <button
                type="button"
                disabled={!addressId}
                onClick={() => setStep("payment")}
                className="btn-primary mt-2 w-full sm:w-auto"
              >
                Continue
              </button>
            </div>
          )}

          {step === "payment" && (
            <div className="flex flex-col gap-4">
              <h1 className="font-headline text-headline-md text-navy">Payment Method</h1>
              <label className="flex items-start gap-3 rounded-md border border-outline p-4">
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === "COD"}
                  disabled={Boolean(cod && !cod.allowed)}
                  onChange={() => setPaymentMethod("COD")}
                  className="mt-1"
                />
                <span>
                  <span className="font-label text-label-lg">Cash on Delivery</span>
                  {cod && !cod.allowed && <span className="mt-1 block text-body-sm text-muted">{cod.reason}</span>}
                </span>
              </label>
              <label className="flex items-start gap-3 rounded-md border border-outline p-4">
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === "ONLINE"}
                  onChange={() => setPaymentMethod("ONLINE")}
                  className="mt-1"
                />
                <span>
                  <span className="font-label text-label-lg">Pay online</span>
                  <span className="mt-1 block text-body-sm text-muted">
                    Local stub — authorized immediately, no real card charge.
                  </span>
                </span>
              </label>
              <div className="flex flex-wrap gap-3">
                <button type="button" onClick={() => setStep("delivery")} className="btn-ghost">
                  Back
                </button>
                <button type="button" onClick={() => setStep("review")} className="btn-primary">
                  Continue
                </button>
              </div>
            </div>
          )}

          {step === "review" && (
            <div className="flex flex-col gap-4">
              <h1 className="font-headline text-headline-md text-navy">Review order</h1>
              {selectedAddress && (
                <p className="font-body text-body-md">
                  Deliver to {selectedAddress.line1}, {selectedAddress.city}
                </p>
              )}
              <p className="font-body text-body-md">Pay by {paymentMethod === "COD" ? "cash on delivery" : "online payment"}</p>
              <ul className="divide-y divide-outline">
                {cart?.items.map((item) => (
                  <li key={item.variantId} className="flex items-center justify-between gap-3 py-3">
                    <span className="font-body text-body-md">
                      {item.productName} · {item.label} × {item.quantity}
                    </span>
                    <span className="tabular-nums">{item.lineTotalMinor == null ? "—" : formatCents(item.lineTotalMinor)}</span>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-3">
                <button type="button" onClick={() => setStep("payment")} className="btn-ghost">
                  Back
                </button>
                <button
                  type="button"
                  disabled={pending || !cart?.readyForCheckout || !addressId}
                  onClick={() => void onPlaceOrder()}
                  className="btn-primary"
                >
                  {pending ? "Placing…" : "Place Order"}
                </button>
              </div>
            </div>
          )}
        </section>

        <aside className="card h-fit p-6">
          <h2 className="font-headline text-headline-sm text-navy">Order Summary</h2>
          <ul className="mt-4 flex flex-col gap-3">
            {cart?.items.map((item) => {
              const packs = item.productId ? comboItems.get(item.productId) : undefined;
              return (
              <li key={item.variantId} className="flex gap-3">
                <CartLinePhoto
                  name={item.productName}
                  imageUrl={item.imageUrl}
                  comboItems={packs}
                  className="h-12 w-16 shrink-0 rounded-md"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-label text-label-lg">{item.productName}</p>
                  <p className="font-body text-body-sm text-muted">
                    {item.label} × {item.quantity}
                  </p>
                  {packs && packs.length > 0 && (
                    <p className="mt-1 font-body text-body-sm text-muted">
                      {packs.map((pack) => `${pack.quantity} × ${pack.productName}`).join(" · ")}
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <p className="font-label text-label-md tabular-nums">
                    {item.lineTotalMinor == null ? "—" : formatCents(item.lineTotalMinor)}
                  </p>
                  {item.unitPriceMinor != null && item.compareAtMinor && item.compareAtMinor > item.unitPriceMinor ? (
                    <p className="font-body text-body-sm tabular-nums text-muted line-through">
                      {formatCents(item.compareAtMinor * item.quantity)}
                    </p>
                  ) : null}
                </div>
              </li>
              );
            })}
          </ul>
          <div className="mt-4 flex items-center justify-between border-t border-outline pt-4 font-headline text-title-lg">
            <span>Total</span>
            <span className="tabular-nums text-primary">{formatCents(cart?.subtotalMinor ?? 0)}</span>
          </div>
          <PaymentOptions />
        </aside>
      </div>
    </div>
  );
}
