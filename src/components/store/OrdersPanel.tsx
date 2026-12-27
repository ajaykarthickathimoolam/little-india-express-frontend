"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ApiError,
  cancelMyOrder,
  getMyOrder,
  getPaymentForOrder,
  listMyOrders,
  type Order,
  type OrderSummary,
  type Payment,
} from "@/lib/api";
import { formatCents } from "@/lib/money";
import { readSession } from "@/lib/session";
import { OrdersSkeleton } from "@/components/ui/Skeleton";

export function OrdersPanel({ orderId }: { orderId?: string }) {
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [detail, setDetail] = useState<Order | null>(null);
  const [payment, setPayment] = useState<Payment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [ready, setReady] = useState(false);

  const load = useCallback(async () => {
    if (!readSession()) {
      setSignedIn(false);
      setReady(true);
      return;
    }
    setSignedIn(true);
    setError(null);
    try {
      if (orderId) {
        const next = await getMyOrder(orderId);
        setDetail(next);
        setOrders([]);
        try {
          setPayment(await getPaymentForOrder(orderId));
        } catch {
          setPayment(null);
        }
      } else {
        setOrders(await listMyOrders());
        setDetail(null);
        setPayment(null);
      }
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Orders could not be loaded.");
    } finally {
      setReady(true);
    }
  }, [orderId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onCancel(id: string) {
    setPending(true);
    setError(null);
    try {
      const cancelled = await cancelMyOrder(id);
      setDetail(cancelled);
      await load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not cancel that order.");
    } finally {
      setPending(false);
    }
  }

  if (!ready) {
    return <OrdersSkeleton />;
  }

  if (!signedIn) {
    return (
      <section className="card p-gutter-xl">
        <p className="eyebrow">History</p>
        <h1 className="mt-2 font-headline text-headline-md text-navy">Your orders</h1>
        <p className="mt-3 font-body text-body-lg text-muted">
          Sign in on the <Link href="/login" className="text-primary underline">Login</Link> page to see past orders.
        </p>
      </section>
    );
  }

  if (detail) {
    return (
      <div className="flex flex-col gap-gutter-lg">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-body text-label-md text-on-surface/70">Order</p>
            <h1 className="font-headline text-headline-lg text-navy">{detail.orderNumber}</h1>
            <p className="mt-1 font-body text-body-md">
              {detail.status} · placed {new Date(detail.placedAt).toLocaleString()}
              {payment ? ` · ${payment.method} ${payment.status}` : ""}
            </p>
          </div>
          <div className="flex gap-4">
            <Link href={`/track`} className="font-body text-label-md text-primary underline">
              Track
            </Link>
            <Link href="/orders" className="font-body text-label-md text-primary underline">
              All orders
            </Link>
          </div>
        </header>
        {error && (
          <p className="card p-gutter-md font-body text-body-md" role="alert">
            {error}
          </p>
        )}
        <section className="card p-gutter-lg">
          <h2 className="font-headline text-title-md">Deliver to</h2>
          <p className="mt-2 font-body text-body-md">
            {detail.delivery.recipientName}
            <br />
            {detail.delivery.line1}
            {detail.delivery.line2 ? `, ${detail.delivery.line2}` : ""}
            <br />
            {detail.delivery.city}, {detail.delivery.region} {detail.delivery.postalCode}
          </p>
        </section>
        <ul className="flex flex-col gap-2">
          {detail.lines.map((line) => (
            <li key={`${line.variantId}-${line.sku}`} className="flex justify-between gap-3 card p-gutter-md">
              <div>
                <p className="font-headline text-title-md">{line.productName}</p>
                <p className="font-body text-body-md text-on-surface/80">
                  {line.variantLabel} · qty {line.quantity}
                </p>
              </div>
              <p className="font-mono text-mono-md tabular-nums">{formatCents(line.lineTotalMinor)}</p>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-headline text-headline-sm">Total {formatCents(detail.totalMinor)}</p>
          {detail.status === "PLACED" && (
            <button
              type="button"
              disabled={pending}
              onClick={() => void onCancel(detail.orderId)}
              className="btn-ghost"
            >
              Cancel order
            </button>
          )}
        </div>
        <section>
          <h2 className="font-headline text-title-md">Status history</h2>
          <ol className="mt-2 flex flex-col gap-2">
            {detail.history.map((change, index) => (
              <li key={`${change.changedAt}-${index}`} className="font-body text-body-md">
                <span className="font-body text-label-md">{change.toStatus}</span>
                {change.reason ? ` — ${change.reason}` : ""} · {new Date(change.changedAt).toLocaleString()}
              </li>
            ))}
          </ol>
        </section>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header>
        <p className="eyebrow text-white [text-shadow:0_1px_2px_rgba(120,52,8,0.35)]">History</p>
        <h1 className="mt-2 font-headline text-headline-lg text-navy">My Orders</h1>
        <p className="mt-2 max-w-prose font-body text-body-lg text-muted">
          Follow each order, open the details, or track delivery from packing to your door.
        </p>
      </header>
      {error && (
        <p className="card p-gutter-md font-body text-body-md" role="alert">
          {error}
        </p>
      )}
      {orders.length === 0 && !error && (
        <p className="card p-gutter-lg font-body text-body-lg">
          No orders yet. Checkout from the <Link href="/cart" className="text-primary underline">cart</Link>.
        </p>
      )}
      <ul className="flex flex-col gap-3">
        {orders.map((order) => (
          <li key={order.orderId}>
            <Link
              href={`/orders/${order.orderId}`}
              className="flex flex-wrap items-center justify-between gap-3 card p-gutter-lg hover:border-primary"
            >
              <div>
                <p className="font-headline text-title-md">{order.orderNumber}</p>
                <p className="font-body text-body-md text-on-surface/80">
                  {order.status} · {order.itemCount} items · {new Date(order.placedAt).toLocaleString()}
                </p>
              </div>
              <p className="font-headline text-title-md tabular-nums text-primary">{formatCents(order.totalMinor)}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
