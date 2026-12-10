"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import {
  ApiError,
  getPaymentForOrder,
  listMyOrders,
  trackOrder,
  type OrderSummary,
  type Payment,
  type Tracking,
} from "@/lib/api";
import { readSession } from "@/lib/session";

export function TrackingPanel({ orderId }: { orderId?: string }) {
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [tracking, setTracking] = useState<Tracking | null>(null);
  const [payment, setPayment] = useState<Payment | null>(null);
  const [selected, setSelected] = useState(orderId ?? "");
  const [error, setError] = useState<string | null>(null);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    if (!readSession()) {
      setSignedIn(false);
      return;
    }
    setSignedIn(true);
    listMyOrders()
      .then((list) => {
        setOrders(list);
        setSelected((current) => current || orderId || list[0]?.orderId || "");
      })
      .catch(() => setOrders([]));
  }, [orderId]);

  useEffect(() => {
    if (!signedIn || !selected) {
      setTracking(null);
      return;
    }
    let cancelled = false;
    trackOrder(selected)
      .then((next) => {
        if (!cancelled) {
          setTracking(next);
          setError(null);
        }
      })
      .catch((caught: unknown) => {
        if (!cancelled) {
          setTracking(null);
          setError(caught instanceof ApiError ? caught.message : "Tracking could not be loaded.");
        }
      });
    getPaymentForOrder(selected)
      .then((next) => {
        if (!cancelled) {
          setPayment(next);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPayment(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selected, signedIn]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = String(new FormData(event.currentTarget).get("orderId") || "");
    setSelected(next);
  }

  if (!signedIn) {
    return (
      <section className="card p-gutter-xl">
        <p className="eyebrow">Delivery</p>
        <h1 className="mt-2 font-headline text-headline-md text-primary">Track an order</h1>
        <p className="mt-3 font-body text-body-lg text-muted">
          Sign in on the <Link href="/account" className="text-primary underline">Account</Link> page to follow pick, pack and delivery.
        </p>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header>
        <p className="eyebrow">Delivery</p>
        <h1 className="mt-2 font-headline text-headline-lg text-primary">Track an order</h1>
        <p className="mt-2 max-w-prose font-body text-body-lg text-muted">
          Follow confirmation, pick and pack, driver assignment and delivery. Payment status shows when a payment exists.
        </p>
      </header>

      <form onSubmit={onSubmit} className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-72 flex-col gap-1">
          <span className="font-body text-label-md">Your orders</span>
          <select
            name="orderId"
            value={selected}
            onChange={(event) => setSelected(event.target.value)}
            className="field"
          >
            <option value="">Select an order</option>
            {orders.map((order) => (
              <option key={order.orderId} value={order.orderId}>
                {order.orderNumber} · {order.status}
              </option>
            ))}
          </select>
        </label>
      </form>

      {error && (
        <p className="card p-gutter-md font-body text-body-md" role="alert">
          {error}
        </p>
      )}

      {tracking && (
        <section className="card p-gutter-lg">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-headline text-headline-sm">{tracking.orderNumber}</h2>
              <p className="font-body text-body-md">Current step: {tracking.currentStep.replaceAll("_", " ")}</p>
              {tracking.driverName && <p className="font-body text-body-md text-on-surface/80">Driver: {tracking.driverName}</p>}
              {payment && (
                <p className="font-body text-body-md text-on-surface/80">
                  Payment: {payment.method} · {payment.status.replaceAll("_", " ")}
                </p>
              )}
            </div>
            <Link href={`/orders/${tracking.orderId}`} className="font-body text-label-md text-primary underline">
              Order details
            </Link>
          </div>
          <p className="mt-3 font-body text-body-md text-on-surface/80">
            {tracking.address.line1}, {tracking.address.city}, {tracking.address.region} {tracking.address.postalCode}
          </p>
          <ol className="mt-6 flex flex-col gap-3">
            {tracking.timeline.map((step) => (
              <li key={step.code} className="flex items-start gap-3">
                <span
                  className={`mt-1 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                    step.done ? "bg-primary text-on-primary" : "border border-outline bg-surface"
                  }`}
                  aria-hidden="true"
                >
                  {step.done ? "✓" : ""}
                </span>
                <span>
                  <span className="font-body text-label-md">{step.label}</span>
                  {step.at && (
                    <span className="mt-0.5 block font-body text-body-sm text-on-surface/70">
                      {new Date(step.at).toLocaleString()}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
