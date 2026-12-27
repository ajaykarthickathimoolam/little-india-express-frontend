"use client";

import { useCallback, useState } from "react";
import {
  ApiError,
  cancelAdminOrder,
  confirmOrder,
  getAdminOrder,
  listAdminOrders,
  type Order,
  type OrderSummary,
} from "@/lib/api";
import { useAdminLoader } from "@/lib/admin-session";
import { AdminTableSkeleton } from "@/components/ui/Skeleton";
import { formatCents } from "@/lib/money";
import type { Session } from "@/lib/session";

const statusFilters: { value: "" | OrderSummary["status"]; label: string }[] = [
  { value: "", label: "All orders" },
  { value: "PLACED", label: "Needs confirmation" },
  { value: "CONFIRMED", label: "Confirmed" },
  { value: "CANCELLED", label: "Cancelled" },
];

const statusCopy: Record<
  OrderSummary["status"],
  { label: string; hint: string; className: string }
> = {
  PLACED: {
    label: "Needs confirmation",
    hint: "Shopper placed this order. Confirm it to lock it in, or cancel to return stock.",
    className: "border border-secondary/40 bg-secondary/10 text-secondary",
  },
  CONFIRMED: {
    label: "Confirmed",
    hint: "Store has accepted this order. The shopper can no longer cancel it themselves.",
    className: "bg-primary text-on-primary",
  },
  CANCELLED: {
    label: "Cancelled",
    hint: "This order was cancelled and held stock was returned.",
    className: "bg-ink text-on-primary",
  },
};

export function OrderAdmin() {
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [detail, setDetail] = useState<Order | null>(null);
  const [filter, setFilter] = useState<"" | OrderSummary["status"]>("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const isAdmin = Boolean(session?.roles.includes("ADMIN"));

  const load = useCallback(async (nextSession: Session | null, status: "" | OrderSummary["status"] = filter) => {
    setSession(nextSession);
    if (!nextSession?.roles.includes("ADMIN")) {
      setOrders([]);
      setDetail(null);
      setError(null);
      return;
    }
    setPending(true);
    setError(null);
    try {
      setOrders(await listAdminOrders(status || undefined));
    } catch (caught) {
      setOrders([]);
      setError(caught instanceof ApiError ? caught.message : "Orders could not be loaded.");
    } finally {
      setPending(false);
    }
  }, [filter]);

  useAdminLoader(load);

  async function openOrder(orderId: string) {
    setPending(true);
    setError(null);
    try {
      setDetail(await getAdminOrder(orderId));
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "That order could not be loaded.");
    } finally {
      setPending(false);
    }
  }

  async function onConfirm(orderId: string) {
    setPending(true);
    setError(null);
    try {
      setDetail(await confirmOrder(orderId));
      setOrders(await listAdminOrders(filter || undefined));
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not confirm that order.");
    } finally {
      setPending(false);
    }
  }

  async function onCancel(orderId: string) {
    setPending(true);
    setError(null);
    try {
      setDetail(await cancelAdminOrder(orderId, "Cancelled by the store"));
      setOrders(await listAdminOrders(filter || undefined));
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not cancel that order.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header>
        <h1 className="font-headline text-headline-lg text-on-surface">Orders</h1>
        <p className="mt-2 max-w-prose font-body text-body-lg text-on-surface/80">
          Review each order, confirm ones that are ready to prepare, or cancel to return held stock to the shelf.
        </p>
      </header>

      {isAdmin && (
        <div className="flex flex-wrap gap-2">
          {statusFilters.map((item) => (
            <button
              key={item.value || "ALL"}
              type="button"
              onClick={() => {
                setFilter(item.value);
                void load(session, item.value);
              }}
              className={`rounded-full border px-4 py-1.5 font-body text-label-md ${
                filter === item.value
                  ? "border-primary bg-primary text-on-primary"
                  : "border-outline bg-surface-card hover:border-primary"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      {pending && orders.length === 0 && <AdminTableSkeleton />}
      {error && (
        <p className="card p-gutter-md font-body text-body-md" role="alert">
          {error}
        </p>
      )}

      {detail && (
        <section className="card p-gutter-lg">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-label text-label-md uppercase tracking-[0.08em] text-on-surface/70">Order details</p>
              <h2 className="mt-1 font-headline text-headline-sm">{detail.orderNumber}</h2>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <StatusBadge status={detail.status} />
                <span className="font-body text-body-md text-on-surface">
                  {detail.delivery.recipientName} · {formatCents(detail.totalMinor)}
                </span>
              </div>
              <p className="mt-2 max-w-prose font-body text-body-md text-on-surface/80">{statusCopy[detail.status].hint}</p>
              <p className="mt-2 font-body text-body-sm text-on-surface/70">
                Deliver to {detail.delivery.recipientName}, {detail.delivery.line1}
                {detail.delivery.line2 ? `, ${detail.delivery.line2}` : ""}, {detail.delivery.city},{" "}
                {detail.delivery.region} {detail.delivery.postalCode}
              </p>
              <p className="mt-1 font-body text-body-sm text-on-surface/70">Phone {detail.delivery.phone}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {detail.status === "PLACED" && (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => void onConfirm(detail.orderId)}
                  className="btn-primary px-4 py-2 text-label-md"
                >
                  Confirm order
                </button>
              )}
              {detail.status !== "CANCELLED" && (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => void onCancel(detail.orderId)}
                  className="rounded border border-outline bg-surface px-4 py-2 font-body text-label-md disabled:opacity-50"
                >
                  Cancel order
                </button>
              )}
              <button
                type="button"
                onClick={() => setDetail(null)}
                className="rounded border border-outline bg-surface px-4 py-2 font-body text-label-md"
              >
                Close details
              </button>
            </div>
          </div>
          <div className="mt-5">
            <h3 className="font-label text-label-md uppercase tracking-[0.08em] text-on-surface/70">Items in this order</h3>
            <ul className="mt-3 flex flex-col gap-2">
              {detail.lines.map((line) => (
                <li key={line.variantId} className="flex justify-between gap-3 border-t border-outline/60 pt-2 font-body text-body-md first:border-t-0 first:pt-0">
                  <span>
                    {line.productName} ({line.variantLabel}) × {line.quantity}
                  </span>
                  <span className="font-mono text-mono-sm tabular-nums">{formatCents(line.lineTotalMinor)}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {isAdmin && orders.length === 0 && !pending && (
        <p className="card p-gutter-md font-body text-body-md text-on-surface/80">No orders in this view yet.</p>
      )}

      {orders.length > 0 && (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Status</th>
                <th>Customer</th>
                <th>Items</th>
                <th>Total</th>
                <th className="w-px">What you can do</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.orderId} className={detail?.orderId === order.orderId ? "is-selected" : undefined}>
                  <td className="font-headline text-title-md">{order.orderNumber}</td>
                  <td>
                    <StatusBadge status={order.status} />
                  </td>
                  <td>{order.recipientName}</td>
                  <td>{order.itemCount}</td>
                  <td className="font-headline text-title-md tabular-nums text-primary">{formatCents(order.totalMinor)}</td>
                  <td className="actions">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="rounded border border-outline bg-surface px-3 py-1.5 font-label text-label-md text-on-surface hover:border-primary"
                        onClick={() => void openOrder(order.orderId)}
                      >
                        View details
                      </button>
                      {order.status === "PLACED" && (
                        <button
                          type="button"
                          disabled={pending}
                          className="btn-primary px-3 py-1.5 text-label-md"
                          onClick={() => void onConfirm(order.orderId)}
                        >
                          Confirm order
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: OrderSummary["status"] }) {
  const copy = statusCopy[status];
  return (
    <span className={`inline-flex w-fit rounded-full px-3 py-1 font-label text-label-md ${copy.className}`}>{copy.label}</span>
  );
}
