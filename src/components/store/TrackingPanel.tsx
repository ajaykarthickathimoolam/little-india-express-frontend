"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ApiError,
  getPaymentForOrder,
  listMyOrders,
  trackOrder,
  type OrderSummary,
  type Payment,
  type Tracking,
} from "@/lib/api";
import { formatCents } from "@/lib/money";
import { readSession } from "@/lib/session";
import { TrackingSkeleton } from "@/components/ui/Skeleton";

function stepIcon(code: string) {
  switch (code) {
    case "PLACED":
      return "receipt_long";
    case "CONFIRMED":
      return "task_alt";
    case "PICKING":
    case "PACKED":
      return "package_2";
    case "OUT_FOR_DELIVERY":
    case "DISPATCHED":
      return "local_shipping";
    case "DELIVERED":
      return "home";
    case "CANCELLED":
      return "cancel";
    default:
      return "radio_button_unchecked";
  }
}

function statusTone(status: string) {
  const value = status.toUpperCase();
  if (value.includes("DELIVER") || value === "COMPLETED") {
    return "bg-sage-green/15 text-sage-green";
  }
  if (value.includes("CANCEL")) {
    return "bg-alert/15 text-alert";
  }
  if (value.includes("OUT") || value.includes("DISPATCH") || value.includes("PICK") || value.includes("PACK")) {
    return "bg-gold/20 text-on-gold";
  }
  return "bg-primary/10 text-primary";
}

const VISIBLE_ORDERS = 3;

export function TrackingPanel({ orderId }: { orderId?: string }) {
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [tracking, setTracking] = useState<Tracking | null>(null);
  const [payment, setPayment] = useState<Payment | null>(null);
  const [selected, setSelected] = useState(orderId ?? "");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    if (!readSession()) {
      setSignedIn(false);
      setAuthReady(true);
      return;
    }
    setSignedIn(true);
    listMyOrders()
      .then((list) => {
        setOrders(list);
        setSelected((current) => current || orderId || list[0]?.orderId || "");
      })
      .catch(() => setOrders([]))
      .finally(() => setAuthReady(true));
  }, [orderId]);

  useEffect(() => {
    if (!signedIn || !selected) {
      setTracking(null);
      setPayment(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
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
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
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

  const selectedOrder = useMemo(
    () => orders.find((order) => order.orderId === selected) ?? null,
    [orders, selected],
  );

  const { visibleOrders, overflowOrders } = useMemo(() => {
    if (orders.length <= VISIBLE_ORDERS) {
      return { visibleOrders: orders, overflowOrders: [] as OrderSummary[] };
    }
    const selectedIndex = orders.findIndex((order) => order.orderId === selected);
    const pinned =
      selectedIndex >= VISIBLE_ORDERS
        ? [orders[selectedIndex], ...orders.filter((order) => order.orderId !== selected)].slice(0, VISIBLE_ORDERS)
        : orders.slice(0, VISIBLE_ORDERS);
    const pinnedIds = new Set(pinned.map((order) => order.orderId));
    return {
      visibleOrders: pinned,
      overflowOrders: orders.filter((order) => !pinnedIds.has(order.orderId)),
    };
  }, [orders, selected]);

  const currentIndex = tracking?.timeline.findIndex((step) => !step.done) ?? -1;
  const activeIndex =
    tracking == null
      ? -1
      : currentIndex === -1
        ? Math.max(tracking.timeline.length - 1, 0)
        : Math.max(currentIndex - 1, 0);

  if (!authReady) {
    return <TrackingSkeleton />;
  }

  if (!signedIn) {
    return (
      <section className="overflow-hidden rounded-2xl border border-outline/70 bg-surface-card shadow-card">
        <div className="brand-panel px-6 py-10 text-on-primary sm:px-10 sm:py-12">
          <p className="font-label text-label-sm uppercase tracking-[0.18em] text-gold">Delivery</p>
          <h1 className="mt-3 max-w-lg font-headline text-headline-lg text-on-primary">
            Follow your order from kitchen to door.
          </h1>
          <p className="mt-3 max-w-md font-body text-body-lg text-on-primary/85">
            Sign in to see live progress for confirmation, packing, driver assignment, and delivery.
          </p>
          <Link href="/login" className="btn-primary mt-8 inline-flex">
            Sign in to track
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="eyebrow text-white [text-shadow:0_1px_2px_rgba(120,52,8,0.35)]">Delivery</p>
          <h1 className="mt-2 font-headline text-headline-lg text-navy">Track Your Order</h1>
          <p className="mt-2 max-w-xl font-body text-body-lg text-muted">
            Live progress from confirmation through pick, pack, and delivery — plus payment status when it exists.
          </p>
        </div>
        <Link href="/orders" className="font-label text-label-md text-primary hover:underline">
          View all orders →
        </Link>
      </header>

      {orders.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-outline bg-surface-card px-6 py-12 text-center">
          <span className="material-symbols-outlined text-[2rem] text-gold" aria-hidden="true">
            local_shipping
          </span>
          <h2 className="mt-3 font-headline text-headline-sm text-on-surface">No orders to track yet</h2>
          <p className="mx-auto mt-2 max-w-sm font-body text-body-md text-muted">
            Once you place an order, it will show up here with a step-by-step delivery timeline.
          </p>
          <Link href="/groceries" className="btn-primary mt-6 inline-flex">
            Shop the pantry
          </Link>
        </section>
      ) : (
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-label text-label-md uppercase tracking-[0.12em] text-muted">Your orders</h2>
            <p className="font-body text-body-sm text-muted">{orders.length} recent</p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {visibleOrders.map((order) => {
              const active = order.orderId === selected;
              return (
                <button
                  key={order.orderId}
                  type="button"
                  onClick={() => {
                    setSelected(order.orderId);
                    setMoreOpen(false);
                  }}
                  aria-pressed={active}
                  className={`rounded-2xl border px-4 py-3 text-left transition ${
                    active
                      ? "border-primary bg-primary text-on-primary shadow-soft"
                      : "border-outline bg-surface-card text-on-surface hover:border-primary/50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-headline text-title-md">{order.orderNumber}</span>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 font-label text-label-sm uppercase tracking-wide ${
                        active ? "bg-on-primary/15 text-on-primary" : statusTone(order.status)
                      }`}
                    >
                      {order.status.replaceAll("_", " ")}
                    </span>
                  </div>
                  <p className={`mt-2 truncate font-body text-body-sm ${active ? "text-on-primary/80" : "text-muted"}`}>
                    {new Date(order.placedAt).toLocaleDateString()} · {order.itemCount} item
                    {order.itemCount === 1 ? "" : "s"}
                  </p>
                  <p className={`mt-1 font-label text-label-md tabular-nums ${active ? "text-gold" : "text-primary"}`}>
                    {formatCents(order.totalMinor)}
                  </p>
                </button>
              );
            })}
            {overflowOrders.length > 0 && (
              <div className="relative">
                <button
                  type="button"
                  aria-expanded={moreOpen}
                  aria-haspopup="listbox"
                  onClick={() => setMoreOpen((open) => !open)}
                  className={`flex h-full min-h-[5.5rem] w-full flex-col items-center justify-center gap-1 rounded-2xl border border-dashed px-4 py-3 transition ${
                    moreOpen
                      ? "border-primary bg-primary/5 text-primary"
                      : "border-outline bg-surface-card text-muted hover:border-primary hover:text-primary"
                  }`}
                >
                  <span className="font-headline text-headline-sm tracking-[0.2em]" aria-hidden="true">
                    ···
                  </span>
                  <span className="font-label text-label-md">
                    {overflowOrders.length} more order{overflowOrders.length === 1 ? "" : "s"}
                  </span>
                </button>
                {moreOpen && (
                  <>
                    <button
                      type="button"
                      className="fixed inset-0 z-20 cursor-default"
                      aria-label="Close more orders"
                      onClick={() => setMoreOpen(false)}
                    />
                    <ul
                      role="listbox"
                      aria-label="More orders"
                      className="absolute right-0 top-[calc(100%+0.5rem)] z-30 max-h-72 w-full min-w-[16rem] overflow-y-auto rounded-2xl border border-outline bg-surface-card p-2 shadow-drawer sm:left-0 sm:right-auto"
                    >
                      {overflowOrders.map((order) => (
                        <li key={order.orderId}>
                          <button
                            type="button"
                            role="option"
                            aria-selected={order.orderId === selected}
                            onClick={() => {
                              setSelected(order.orderId);
                              setMoreOpen(false);
                            }}
                            className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-surface"
                          >
                            <span className="min-w-0">
                              <span className="block truncate font-label text-label-lg text-on-surface">
                                {order.orderNumber}
                              </span>
                              <span className="block truncate font-body text-body-sm text-muted">
                                {new Date(order.placedAt).toLocaleDateString()} · {formatCents(order.totalMinor)}
                              </span>
                            </span>
                            <span className={`shrink-0 rounded-full px-2 py-0.5 font-label text-label-sm uppercase ${statusTone(order.status)}`}>
                              {order.status.replaceAll("_", " ")}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {error && (
        <p className="rounded-2xl border border-alert/30 bg-alert/10 px-4 py-3 font-body text-body-md text-alert" role="alert">
          {error}
        </p>
      )}

      {loading && !tracking && (
        <TrackingSkeleton />
      )}

      {tracking && (
        <section className="overflow-hidden rounded-2xl border border-outline/70 bg-surface-card shadow-card">
          <div className="brand-panel px-5 py-6 text-on-primary sm:px-8 sm:py-7">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="font-label text-label-sm uppercase tracking-[0.16em] text-gold">Now at</p>
                <h2 className="mt-2 font-headline text-headline-md text-on-primary">
                  {tracking.currentStep.replaceAll("_", " ")}
                </h2>
                <p className="mt-1 font-body text-body-md text-on-primary/85">
                  Order {tracking.orderNumber}
                  {selectedOrder ? ` · placed ${new Date(selectedOrder.placedAt).toLocaleString()}` : ""}
                </p>
              </div>
              <Link
                href={`/orders/${tracking.orderId}`}
                className="rounded-full bg-white/15 px-4 py-2 font-label text-label-md text-on-primary backdrop-blur-sm transition hover:bg-white/25"
              >
                Order details
              </Link>
            </div>
          </div>

          <div className="border-b border-outline/70 px-5 py-6 sm:px-8">
            <div className="mb-5 h-1.5 overflow-hidden rounded-full bg-outline/70">
              <div
                className="h-full rounded-full bg-primary transition-all duration-500"
                style={{
                  width: `${Math.round(
                    ((tracking.timeline.filter((step) => step.done).length || (tracking.timeline.length ? 0.15 : 0)) /
                      Math.max(tracking.timeline.length, 1)) *
                      100,
                  )}%`,
                }}
              />
            </div>
            <ol className="flex flex-col">
              {tracking.timeline.map((step, index) => {
                const isActive = index === activeIndex;
                const isDone = step.done;
                const isLast = index === tracking.timeline.length - 1;
                return (
                  <li key={step.code} className="relative flex gap-4 pb-5 last:pb-0">
                    {!isLast && (
                      <span
                        className={`absolute left-[1.1rem] top-9 h-[calc(100%-1.25rem)] w-0.5 ${
                          isDone ? "bg-primary" : "bg-outline"
                        }`}
                        aria-hidden="true"
                      />
                    )}
                    <span
                      className={`relative z-[1] inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border ${
                        isDone
                          ? "border-primary bg-primary text-on-primary"
                          : isActive
                            ? "border-gold bg-gold text-on-gold"
                            : "border-outline bg-surface text-muted"
                      }`}
                      aria-hidden="true"
                    >
                      <span className="material-symbols-outlined text-[1.1rem]">
                        {isDone ? "check" : stepIcon(step.code)}
                      </span>
                    </span>
                    <div className="min-w-0 pt-1">
                      <p
                        className={`font-label text-label-lg ${
                          isDone || isActive ? "text-on-surface" : "text-muted"
                        }`}
                      >
                        {step.label}
                      </p>
                      <p className="mt-0.5 font-body text-body-sm text-muted">
                        {step.at ? new Date(step.at).toLocaleString() : "Pending"}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>

          <div className="grid gap-4 px-5 py-6 sm:grid-cols-3 sm:px-8">
            <div className="rounded-xl bg-surface px-4 py-3">
              <p className="font-label text-label-sm uppercase tracking-[0.12em] text-muted">Deliver to</p>
              <p className="mt-2 font-headline text-title-md text-on-surface">{tracking.address.recipientName}</p>
              <p className="mt-1 font-body text-body-md text-muted">
                {tracking.address.line1}
                {tracking.address.line2 ? `, ${tracking.address.line2}` : ""}
              </p>
              <p className="font-body text-body-md text-muted">
                {tracking.address.city}, {tracking.address.region} {tracking.address.postalCode}
              </p>
            </div>
            <div className="rounded-xl bg-surface px-4 py-3">
              <p className="font-label text-label-sm uppercase tracking-[0.12em] text-muted">Driver</p>
              <p className="mt-2 font-headline text-title-md text-on-surface">
                {tracking.driverName ?? "Not assigned yet"}
              </p>
              <p className="mt-1 font-body text-body-md text-muted">
                {tracking.deliveryStatus
                  ? tracking.deliveryStatus.replaceAll("_", " ")
                  : "Waiting for dispatch"}
              </p>
            </div>
            <div className="rounded-xl bg-surface px-4 py-3">
              <p className="font-label text-label-sm uppercase tracking-[0.12em] text-muted">Payment</p>
              {payment ? (
                <>
                  <p className="mt-2 font-headline text-title-md text-on-surface">{payment.method}</p>
                  <p className="mt-1 font-body text-body-md text-muted">
                    {payment.status.replaceAll("_", " ")}
                  </p>
                </>
              ) : (
                <>
                  <p className="mt-2 font-headline text-title-md text-on-surface">Pending</p>
                  <p className="mt-1 font-body text-body-md text-muted">No payment recorded yet</p>
                </>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
