"use client";

import { useCallback, useMemo, useState } from "react";
import {
  ApiError,
  cancelFulfilment,
  getFulfilment,
  listAdminOrders,
  listFulfilments,
  packFulfilment,
  pickAllFulfilment,
  pickFulfilmentLine,
  readyFulfilment,
  startFulfilment,
  type Fulfilment,
  type FulfilmentSummary,
  type OrderSummary,
} from "@/lib/api";
import { useAdminLoader } from "@/lib/admin-session";
import { AdminTableSkeleton } from "@/components/ui/Skeleton";
import type { Session } from "@/lib/session";

type FulfilmentStatus = "STARTED" | "PICKED" | "PACKED" | "READY_FOR_DISPATCH" | "CANCELLED";
type QueueFilter = "" | "WAITING" | FulfilmentStatus;

type QueueRow =
  | {
      kind: "waiting";
      orderId: string;
      orderNumber: string;
      recipientName: string;
      itemCount: number;
    }
  | {
      kind: "fulfilment";
      item: FulfilmentSummary;
    };

const statusFilters: { value: QueueFilter; label: string }[] = [
  { value: "", label: "All work" },
  { value: "WAITING", label: "Waiting to start" },
  { value: "STARTED", label: "Needs picking" },
  { value: "PICKED", label: "Ready to pack" },
  { value: "PACKED", label: "Packed" },
  { value: "READY_FOR_DISPATCH", label: "Ready for delivery" },
  { value: "CANCELLED", label: "Cancelled" },
];

const statusCopy: Record<
  FulfilmentStatus,
  { label: string; hint: string; nextAction: string | null; className: string }
> = {
  STARTED: {
    label: "Needs picking",
    hint: "Pull each item from the shelf, then pack the order.",
    nextAction: "Mark all picked",
    className: "border border-secondary/40 bg-secondary/10 text-secondary",
  },
  PICKED: {
    label: "Ready to pack",
    hint: "All items are picked. Pack them for the driver.",
    nextAction: "Pack order",
    className: "border border-outline bg-surface text-on-surface",
  },
  PACKED: {
    label: "Packed",
    hint: "This order is packed. Mark it ready so Delivery can assign a driver.",
    nextAction: "Mark ready for delivery",
    className: "bg-primary/15 text-primary",
  },
  READY_FOR_DISPATCH: {
    label: "Ready for delivery",
    hint: "Pick and pack is done. Open Delivery to assign a driver.",
    nextAction: null,
    className: "bg-primary text-on-primary",
  },
  CANCELLED: {
    label: "Cancelled",
    hint: "This pick and pack job was cancelled.",
    nextAction: null,
    className: "bg-ink text-on-primary",
  },
};

function asStatus(value: string): FulfilmentStatus {
  if (value in statusCopy) {
    return value as FulfilmentStatus;
  }
  return "STARTED";
}

export function FulfilmentAdmin() {
  const [session, setSession] = useState<Session | null>(null);
  const [confirmed, setConfirmed] = useState<OrderSummary[]>([]);
  const [items, setItems] = useState<FulfilmentSummary[]>([]);
  const [detail, setDetail] = useState<Fulfilment | null>(null);
  const [filter, setFilter] = useState<QueueFilter>("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const isAdmin = Boolean(session?.roles.includes("ADMIN"));

  const load = useCallback(async (next: Session | null) => {
    setSession(next);
    if (!next?.roles.includes("ADMIN")) {
      setConfirmed([]);
      setItems([]);
      setDetail(null);
      return;
    }
    setPending(true);
    setError(null);
    try {
      const [orders, fulfilments] = await Promise.all([
        listAdminOrders("CONFIRMED", 200),
        listFulfilments(undefined, 200),
      ]);
      setConfirmed(orders);
      setItems(fulfilments);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Fulfilment could not be loaded.");
    } finally {
      setPending(false);
    }
  }, []);

  useAdminLoader(load);

  const waitingOrders = useMemo(() => {
    const started = new Set(items.map((item) => item.orderId));
    return confirmed.filter((order) => !started.has(order.orderId));
  }, [confirmed, items]);

  const rows = useMemo(() => {
    const waitingRows: QueueRow[] = waitingOrders.map((order) => ({
      kind: "waiting",
      orderId: order.orderId,
      orderNumber: order.orderNumber,
      recipientName: order.recipientName,
      itemCount: order.itemCount,
    }));
    const fulfilmentRows: QueueRow[] = items.map((item) => ({ kind: "fulfilment", item }));

    if (filter === "WAITING") {
      return waitingRows;
    }
    if (filter === "") {
      return [...waitingRows, ...fulfilmentRows];
    }
    return fulfilmentRows.filter((row) => row.kind === "fulfilment" && row.item.status === filter);
  }, [filter, items, waitingOrders]);

  async function open(id: string) {
    setPending(true);
    setError(null);
    try {
      setDetail(await getFulfilment(id));
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not load that pick list.");
    } finally {
      setPending(false);
    }
  }

  async function refreshList() {
    const [orders, fulfilments] = await Promise.all([
      listAdminOrders("CONFIRMED", 200),
      listFulfilments(undefined, 200),
    ]);
    setConfirmed(orders);
    setItems(fulfilments);
  }

  async function onStart(orderId: string) {
    setPending(true);
    setError(null);
    try {
      setDetail(await startFulfilment(orderId));
      await refreshList();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not start pick and pack.");
    } finally {
      setPending(false);
    }
  }

  async function run(action: () => Promise<Fulfilment>) {
    setPending(true);
    setError(null);
    try {
      setDetail(await action());
      await refreshList();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "That action failed.");
    } finally {
      setPending(false);
    }
  }

  function nextStep(item: FulfilmentSummary) {
    const status = asStatus(item.status);
    if (status === "STARTED") {
      return () => pickAllFulfilment(item.fulfilmentId);
    }
    if (status === "PICKED") {
      return () => packFulfilment(item.fulfilmentId);
    }
    if (status === "PACKED") {
      return () => readyFulfilment(item.fulfilmentId);
    }
    return null;
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header>
        <h1 className="font-headline text-headline-lg text-on-surface">Fulfilment</h1>
        <p className="mt-2 max-w-prose font-body text-body-lg text-on-surface/80">
          Confirmed orders wait here until you start pick and pack. Then pick items, pack the order, and mark it ready
          for delivery.
        </p>
      </header>

      {error && (
        <p className="card p-gutter-md font-body text-body-md" role="alert">
          {error}
        </p>
      )}

      {isAdmin && (
        <>
          <div className="flex flex-wrap gap-2">
            {statusFilters.map((item) => (
              <button
                key={item.value || "ALL"}
                type="button"
                onClick={() => setFilter(item.value)}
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

          {detail && (
            <section className="card p-gutter-lg">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-label text-label-md uppercase tracking-[0.08em] text-on-surface/70">Pick list</p>
                  <h2 className="mt-1 font-headline text-headline-sm">{detail.orderNumber}</h2>
                  <div className="mt-2">
                    <StatusBadge status={asStatus(detail.status)} />
                  </div>
                  <p className="mt-2 max-w-prose font-body text-body-md text-on-surface/80">
                    {statusCopy[asStatus(detail.status)].hint}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {detail.status === "STARTED" && !detail.lines.every((line) => line.picked) && (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => void run(() => pickAllFulfilment(detail.fulfilmentId))}
                      className="btn-primary px-3 py-2 text-label-md"
                    >
                      Mark all picked
                    </button>
                  )}
                  {(detail.status === "PICKED" ||
                    (detail.status === "STARTED" && detail.lines.every((line) => line.picked))) && (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => void run(() => packFulfilment(detail.fulfilmentId))}
                      className="btn-primary px-3 py-2 text-label-md"
                    >
                      Pack order
                    </button>
                  )}
                  {detail.status === "PACKED" && (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => void run(() => readyFulfilment(detail.fulfilmentId))}
                      className="btn-primary px-3 py-2 text-label-md"
                    >
                      Mark ready for delivery
                    </button>
                  )}
                  {detail.status !== "READY_FOR_DISPATCH" && detail.status !== "CANCELLED" && (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => void run(() => cancelFulfilment(detail.fulfilmentId))}
                      className="rounded border border-outline px-3 py-2 font-body text-label-md disabled:opacity-50"
                    >
                      Cancel pick and pack
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDetail(null)}
                    className="rounded border border-outline px-3 py-2 font-body text-label-md"
                  >
                    Close pick list
                  </button>
                </div>
              </div>

              <div className="mt-5">
                <h3 className="font-label text-label-md uppercase tracking-[0.08em] text-on-surface/70">Items to pick</h3>
                <ul className="mt-3 flex flex-col gap-2">
                  {detail.lines.map((line) => (
                    <li
                      key={line.variantId}
                      className="flex flex-wrap items-center justify-between gap-3 rounded border border-outline bg-surface px-3 py-2"
                    >
                      <span className="font-body text-body-md">
                        {line.productName} ({line.variantLabel}) × {line.quantity}
                        <span className="ml-2 font-label text-label-md text-on-surface/70">
                          {line.picked ? "Picked" : "Still on shelf"}
                        </span>
                      </span>
                      {!line.picked && detail.status === "STARTED" && (
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => void run(() => pickFulfilmentLine(detail.fulfilmentId, line.variantId))}
                          className="rounded border border-outline px-3 py-1.5 font-label text-label-md disabled:opacity-50"
                        >
                          Mark this item picked
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}

          {pending && rows.length === 0 && <AdminTableSkeleton />}
          {rows.length === 0 && !pending && (
            <p className="card p-gutter-md font-body text-body-md text-on-surface/80">
              {filter === "WAITING" || filter === ""
                ? "No confirmed orders are waiting. Confirm an order first, then it will show up here."
                : "No pick and pack jobs in this view yet."}
            </p>
          )}

          {rows.length > 0 && (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Status</th>
                    <th>Items</th>
                    <th className="w-px">What you can do</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    if (row.kind === "waiting") {
                      return (
                        <tr key={`waiting-${row.orderId}`}>
                          <td className="font-headline text-title-md">{row.orderNumber}</td>
                          <td>{row.recipientName}</td>
                          <td>
                            <span className="inline-flex w-fit rounded-full border border-secondary/40 bg-secondary/10 px-3 py-1 font-label text-label-md text-secondary">
                              Waiting to start
                            </span>
                          </td>
                          <td className="font-mono tabular-nums">{row.itemCount} items</td>
                          <td className="actions">
                            <button
                              type="button"
                              disabled={pending}
                              className="btn-primary px-3 py-1.5 text-label-md"
                              onClick={() => void onStart(row.orderId)}
                            >
                              Start pick and pack
                            </button>
                          </td>
                        </tr>
                      );
                    }

                    const status = asStatus(row.item.status);
                    const copy = statusCopy[status];
                    const action = nextStep(row.item);
                    return (
                      <tr
                        key={row.item.fulfilmentId}
                        className={detail?.fulfilmentId === row.item.fulfilmentId ? "is-selected" : undefined}
                      >
                        <td className="font-headline text-title-md">{row.item.orderNumber}</td>
                        <td className="text-on-surface/70">—</td>
                        <td>
                          <StatusBadge status={status} />
                        </td>
                        <td className="font-mono tabular-nums">
                          {row.item.pickedCount}/{row.item.lineCount} picked
                        </td>
                        <td className="actions">
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              className="rounded border border-outline bg-surface px-3 py-1.5 font-label text-label-md text-on-surface hover:border-primary"
                              onClick={() => void open(row.item.fulfilmentId)}
                            >
                              View pick list
                            </button>
                            {action && copy.nextAction && (
                              <button
                                type="button"
                                disabled={pending}
                                className="btn-primary px-3 py-1.5 text-label-md"
                                onClick={() => void run(action)}
                              >
                                {copy.nextAction}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

    </div>
  );
}

function StatusBadge({ status }: { status: FulfilmentStatus }) {
  const copy = statusCopy[status];
  return (
    <span className={`inline-flex w-fit rounded-full px-3 py-1 font-label text-label-md ${copy.className}`}>{copy.label}</span>
  );
}
