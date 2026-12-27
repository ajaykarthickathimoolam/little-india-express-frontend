"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  ApiError,
  assignDelivery,
  completeDelivery,
  createDelivery,
  dispatchDelivery,
  failDelivery,
  getDelivery,
  getDeliveryOtpStatus,
  issueStoreOtp,
  listDeliveries,
  listDeliveryDrivers,
  listFulfilments,
  resendDeliveryOtp,
  type Delivery,
  type DeliveryDriver,
  type DeliverySummary,
  type FulfilmentSummary,
  type OtpStatus,
} from "@/lib/api";
import { useAdminLoader } from "@/lib/admin-session";
import { formatCents } from "@/lib/money";
import { AdminTableSkeleton } from "@/components/ui/Skeleton";
import type { Session } from "@/lib/session";

type DeliveryStatus = "PENDING_ASSIGNMENT" | "ASSIGNED" | "OUT_FOR_DELIVERY" | "DELIVERED" | "FAILED";
type QueueFilter = "" | "READY" | "ACTIVE" | DeliveryStatus;

type QueueRow =
  | {
      kind: "ready";
      fulfilment: FulfilmentSummary;
    }
  | {
      kind: "delivery";
      item: DeliverySummary;
    };

const statusFilters: { value: QueueFilter; label: string }[] = [
  { value: "", label: "All deliveries" },
  { value: "READY", label: "Ready for dispatch" },
  { value: "PENDING_ASSIGNMENT", label: "Needs driver" },
  { value: "ASSIGNED", label: "Driver assigned" },
  { value: "OUT_FOR_DELIVERY", label: "Out for delivery" },
  { value: "DELIVERED", label: "Delivered" },
  { value: "FAILED", label: "Failed" },
];

const driverFilters: { value: QueueFilter; label: string }[] = [
  { value: "ACTIVE", label: "Active stops" },
  { value: "ASSIGNED", label: "Assigned" },
  { value: "OUT_FOR_DELIVERY", label: "Out for delivery" },
  { value: "DELIVERED", label: "Delivered" },
  { value: "FAILED", label: "Failed" },
];

const statusCopy: Record<
  DeliveryStatus,
  { label: string; hint: string; nextAction: string | null; className: string }
> = {
  PENDING_ASSIGNMENT: {
    label: "Needs driver",
    hint: "Assign a driver before sending this order out.",
    nextAction: "Assign driver",
    className: "border border-secondary/40 bg-secondary/10 text-secondary",
  },
  ASSIGNED: {
    label: "Driver assigned",
    hint: "Driver is assigned. Mark the order out for delivery when they leave.",
    nextAction: "Mark out for delivery",
    className: "border border-outline bg-surface text-on-surface",
  },
  OUT_FOR_DELIVERY: {
    label: "Out for delivery",
    hint: "At the door, enter the customer's delivery OTP. For cash-on-delivery, collect cash first, then mark delivered.",
    nextAction: "Confirm delivery",
    className: "bg-primary/15 text-primary",
  },
  DELIVERED: {
    label: "Delivered",
    hint: "This order was delivered.",
    nextAction: null,
    className: "bg-primary text-on-primary",
  },
  FAILED: {
    label: "Failed",
    hint: "Delivery failed. Check the reason and follow up with the customer.",
    nextAction: null,
    className: "bg-ink text-on-primary",
  },
};

function asStatus(value: string): DeliveryStatus {
  if (value in statusCopy) {
    return value as DeliveryStatus;
  }
  return "PENDING_ASSIGNMENT";
}

function mapsHref(parts: Array<string | null | undefined>) {
  const query = parts.filter((part) => part && part.trim()).join(", ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

function telHref(phone: string) {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

function moneyLabel(amountMinor: number | null | undefined) {
  return amountMinor == null ? null : formatCents(amountMinor);
}

export function DeliveryAdmin() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState<FulfilmentSummary[]>([]);
  const [items, setItems] = useState<DeliverySummary[]>([]);
  const [drivers, setDrivers] = useState<DeliveryDriver[]>([]);
  const [driverFilter, setDriverFilter] = useState("");
  const [detail, setDetail] = useState<Delivery | null>(null);
  const [otp, setOtp] = useState("");
  const [cashCollected, setCashCollected] = useState(false);
  const [failReason, setFailReason] = useState("Customer not available");
  const [confirmFail, setConfirmFail] = useState(false);
  const [filter, setFilter] = useState<QueueFilter | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const isAdmin = Boolean(session?.roles.includes("ADMIN"));
  const canOperate = Boolean(session?.roles.includes("ADMIN") || session?.roles.includes("DELIVERY"));
  const canManageQueue = isAdmin;
  const activeFilter = filter ?? (canManageQueue ? "" : "ACTIVE");

  const load = useCallback(async (next: Session | null) => {
    setSession(next);
    const admin = Boolean(next?.roles.includes("ADMIN"));
    const delivery = Boolean(next?.roles.includes("DELIVERY"));
    if (!admin && !delivery) {
      setReady([]);
      setItems([]);
      setDrivers([]);
      setDetail(null);
      return;
    }
    setPending(true);
    setError(null);
    try {
      if (admin) {
        const [fulfilments, deliveries, driverList] = await Promise.all([
          listFulfilments("READY_FOR_DISPATCH", 200),
          listDeliveries(undefined, 200, driverFilter || undefined),
          listDeliveryDrivers(),
        ]);
        setReady(fulfilments);
        setItems(deliveries);
        setDrivers(driverList);
      } else {
        setReady([]);
        setDrivers([]);
        setItems(await listDeliveries(undefined, 200));
      }
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Deliveries could not be loaded.");
    } finally {
      setPending(false);
    }
  }, [driverFilter]);

  useAdminLoader(load);

  const waitingReady = useMemo(() => {
    if (!canManageQueue) {
      return [];
    }
    const alreadyDelivering = new Set(items.map((item) => item.orderId));
    return ready.filter((item) => !alreadyDelivering.has(item.orderId));
  }, [canManageQueue, items, ready]);

  const visibleFilters = canManageQueue ? statusFilters : driverFilters;

  const rows = useMemo(() => {
    const showReady = canManageQueue && !driverFilter;
    const readyRows: QueueRow[] = showReady
      ? waitingReady.map((fulfilment) => ({ kind: "ready", fulfilment }))
      : [];
    const deliveryRows: QueueRow[] = items.map((item) => ({ kind: "delivery", item }));

    if (activeFilter === "READY") {
      return readyRows;
    }
    if (activeFilter === "ACTIVE") {
      return deliveryRows.filter(
        (row) =>
          row.kind === "delivery" &&
          (row.item.status === "ASSIGNED" || row.item.status === "OUT_FOR_DELIVERY")
      );
    }
    if (activeFilter === "") {
      return [...readyRows, ...deliveryRows];
    }
    return deliveryRows.filter((row) => row.kind === "delivery" && row.item.status === activeFilter);
  }, [activeFilter, canManageQueue, driverFilter, items, waitingReady]);

  async function open(id: string) {
    setPending(true);
    setError(null);
    try {
      const next = await getDelivery(id);
      setDetail(next);
      setOtp("");
      setCashCollected(false);
      setConfirmFail(false);
      setFailReason(next.failureReason || "Customer not available");
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not load that delivery.");
    } finally {
      setPending(false);
    }
  }

  async function refresh() {
    if (canManageQueue) {
      const [fulfilments, deliveries, driverList] = await Promise.all([
        listFulfilments("READY_FOR_DISPATCH", 200),
        listDeliveries(undefined, 200, driverFilter || undefined),
        listDeliveryDrivers(),
      ]);
      setReady(fulfilments);
      setItems(deliveries);
      setDrivers(driverList);
      return;
    }
    setReady([]);
    setDrivers([]);
    setItems(await listDeliveries(undefined, 200));
  }

  useEffect(() => {
    if (!canManageQueue || !session) {
      return;
    }
    void refresh().catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [driverFilter]);

  async function onCreate(fulfilmentId: string) {
    setPending(true);
    setError(null);
    try {
      setDetail(await createDelivery(fulfilmentId));
      setOtp("");
      await refresh();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not create delivery.");
    } finally {
      setPending(false);
    }
  }

  async function run(action: () => Promise<Delivery>) {
    setPending(true);
    setError(null);
    try {
      const next = await action();
      setDetail(next);
      setOtp("");
      setConfirmFail(false);
      await refresh();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "That action failed.");
      if (detail) {
        try {
          setDetail(await getDelivery(detail.deliveryId));
        } catch {
          // Keep the current details if the refresh fails.
        }
      }
    } finally {
      setPending(false);
    }
  }

  async function onAssign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail) {
      return;
    }
    const driverUserId = String(new FormData(event.currentTarget).get("driverUserId") || "");
    if (!driverUserId) {
      setError("Choose a delivery staff account.");
      return;
    }
    await run(() => assignDelivery(detail.deliveryId, driverUserId));
  }

  async function onCompleteWithOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail) {
      return;
    }
    const code = otp.trim();
    if (!/^\d{6}$/.test(code)) {
      setError("Enter the 6-digit delivery OTP from the customer before marking delivered.");
      return;
    }
    if (detail.cashCollectedRequired && !cashCollected) {
      setError("Confirm you collected cash from the customer before marking this COD order delivered.");
      return;
    }
    await run(() => completeDelivery(detail.deliveryId, code, detail.cashCollectedRequired ? cashCollected : false));
    setCashCollected(false);
  }

  async function onConfirmFail() {
    if (!detail) {
      return;
    }
    const reason = failReason.trim();
    if (!reason) {
      setError("Enter a fail reason before marking this stop failed.");
      return;
    }
    await run(() => failDelivery(detail.deliveryId, reason));
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header>
        <h1 className="font-headline text-headline-lg text-on-surface">
          {canManageQueue ? "Delivery" : "My stops"}
        </h1>
        <p className="mt-2 max-w-prose font-body text-body-lg text-on-surface/80">
          {canManageQueue
            ? "Packed orders that are ready for dispatch wait here. Create the delivery, assign a delivery staff account, then mark out for delivery. At the door the driver must enter the customer's delivery OTP. For cash-on-delivery, collect cash first, then mark delivered."
            : "Active stops assigned to you appear first. Call or open maps from the stop, then enter the customer's delivery OTP at the door. For cash-on-delivery, collect the amount due first."}
        </p>
      </header>

      {error && (
        <p className="card p-gutter-md font-body text-body-md" role="alert">
          {error}
        </p>
      )}

      {canOperate && (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-2">
              {visibleFilters.map((item) => (
                <button
                  key={item.value || "ALL"}
                  type="button"
                  onClick={() => setFilter(item.value)}
                  className={`rounded-full border px-4 py-1.5 font-body text-label-md ${
                    activeFilter === item.value
                      ? "border-primary bg-primary text-on-primary"
                      : "border-outline bg-surface-card hover:border-primary"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-end gap-3">
              {canManageQueue && (
                <label className="flex min-w-[14rem] flex-col gap-1">
                  <span className="font-label text-label-sm uppercase tracking-[0.08em] text-muted">Driver queue</span>
                  <select
                    value={driverFilter}
                    onChange={(event) => setDriverFilter(event.target.value)}
                    className="field py-2"
                  >
                    <option value="">All drivers</option>
                    {drivers.map((driver) => (
                      <option key={driver.userId} value={driver.userId}>
                        {driver.displayName} · {driver.email}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <button
                type="button"
                disabled={pending}
                onClick={() => void refresh().catch(() => setError("Deliveries could not be refreshed."))}
                className="rounded border border-outline bg-surface-card px-4 py-2 font-body text-label-md disabled:opacity-50"
              >
                Refresh
              </button>
            </div>
          </div>

          {detail && (
            <DeliveryDetailsModal
              detail={detail}
              drivers={drivers}
              otp={otp}
              cashCollected={cashCollected}
              failReason={failReason}
              confirmFail={confirmFail}
              pending={pending}
              canManageQueue={canManageQueue}
              error={error}
              onOtpChange={setOtp}
              onCashCollectedChange={setCashCollected}
              onFailReasonChange={setFailReason}
              onConfirmFailChange={setConfirmFail}
              onClose={() => {
                setDetail(null);
                setOtp("");
                setCashCollected(false);
                setConfirmFail(false);
                setError(null);
              }}
              onAssign={onAssign}
              onDispatch={() => void run(() => dispatchDelivery(detail.deliveryId))}
              onFail={() => void onConfirmFail()}
              onCompleteWithOtp={onCompleteWithOtp}
              onResendOtp={() => void run(() => resendDeliveryOtp(detail.deliveryId))}
              onIssueStoreOtp={() => void run(() => issueStoreOtp(detail.deliveryId))}
            />
          )}

          {pending && rows.length === 0 && <AdminTableSkeleton />}
          {rows.length === 0 && !pending && (
            <p className="card p-gutter-md font-body text-body-md text-on-surface/80">
              {canManageQueue && (activeFilter === "READY" || activeFilter === "")
                ? "No orders are ready for dispatch yet. Mark a fulfilment ready for delivery first."
                : "No deliveries in this view yet."}
            </p>
          )}

          {rows.length > 0 && (
            <>
              <div className={canManageQueue ? "hidden lg:block" : "hidden"}>
                <AdminDeliveryTable
                  rows={rows}
                  detailId={detail?.deliveryId}
                  canManageQueue={canManageQueue}
                  pending={pending}
                  onCreate={onCreate}
                  onOpen={open}
                  onDispatch={(id) => void run(() => dispatchDelivery(id))}
                />
              </div>
              <div className={canManageQueue ? "grid gap-3 lg:hidden" : "grid gap-3"}>
                {rows.map((row) => (
                  <StopCard
                    key={row.kind === "ready" ? `ready-${row.fulfilment.fulfilmentId}` : row.item.deliveryId}
                    row={row}
                    canManageQueue={canManageQueue}
                    pending={pending}
                    onCreate={onCreate}
                    onOpen={open}
                    onDispatch={(id) => void run(() => dispatchDelivery(id))}
                  />
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

function AdminDeliveryTable({
  rows,
  detailId,
  canManageQueue,
  pending,
  onCreate,
  onOpen,
  onDispatch,
}: {
  rows: QueueRow[];
  detailId?: string;
  canManageQueue: boolean;
  pending: boolean;
  onCreate: (fulfilmentId: string) => Promise<void>;
  onOpen: (id: string) => Promise<void>;
  onDispatch: (id: string) => void;
}) {
  return (
    <div className="admin-table-wrap">
      <table className="admin-table">
        <thead>
          <tr>
            <th>Order</th>
            <th>Status</th>
            <th>Customer</th>
            <th>Driver</th>
            <th className="w-px">What you can do</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            if (row.kind === "ready") {
              return (
                <tr key={`ready-${row.fulfilment.fulfilmentId}`}>
                  <td className="font-headline text-title-md">{row.fulfilment.orderNumber}</td>
                  <td>
                    <span className="inline-flex w-fit rounded-full border border-secondary/40 bg-secondary/10 px-3 py-1 font-label text-label-md text-secondary">
                      Ready for dispatch
                    </span>
                  </td>
                  <td className="text-on-surface/70">—</td>
                  <td>—</td>
                  <td className="actions">
                    <button
                      type="button"
                      disabled={pending}
                      className="btn-primary px-3 py-1.5 text-label-md"
                      onClick={() => void onCreate(row.fulfilment.fulfilmentId)}
                    >
                      Create delivery
                    </button>
                  </td>
                </tr>
              );
            }

            const status = asStatus(row.item.status);
            const copy = statusCopy[status];
            const action =
              status === "ASSIGNED"
                ? "dispatch"
                : status === "OUT_FOR_DELIVERY"
                  ? "open"
                  : null;
            return (
              <tr key={row.item.deliveryId} className={detailId === row.item.deliveryId ? "is-selected" : undefined}>
                <td className="font-headline text-title-md">{row.item.orderNumber}</td>
                <td>
                  <StatusBadge status={status} />
                </td>
                <td>
                  {row.item.recipientName}, {row.item.city}
                </td>
                <td>{row.item.driverName || "—"}</td>
                <td className="actions">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="rounded border border-outline bg-surface px-3 py-1.5 font-label text-label-md text-on-surface hover:border-primary"
                      onClick={() => void onOpen(row.item.deliveryId)}
                    >
                      {canManageQueue && status === "PENDING_ASSIGNMENT" ? "Assign driver" : "View details"}
                    </button>
                    {action === "open" && copy.nextAction && (
                      <button
                        type="button"
                        className="btn-primary px-3 py-1.5 text-label-md"
                        onClick={() => void onOpen(row.item.deliveryId)}
                      >
                        {copy.nextAction}
                      </button>
                    )}
                    {action === "dispatch" && copy.nextAction && (
                      <button
                        type="button"
                        disabled={pending}
                        className="btn-primary px-3 py-1.5 text-label-md"
                        onClick={() => onDispatch(row.item.deliveryId)}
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
  );
}

function StopCard({
  row,
  canManageQueue,
  pending,
  onCreate,
  onOpen,
  onDispatch,
}: {
  row: QueueRow;
  canManageQueue: boolean;
  pending: boolean;
  onCreate: (fulfilmentId: string) => Promise<void>;
  onOpen: (id: string) => Promise<void>;
  onDispatch: (id: string) => void;
}) {
  if (row.kind === "ready") {
    return (
      <article className="card p-gutter-md">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-headline text-title-md">{row.fulfilment.orderNumber}</p>
            <p className="mt-1 font-body text-body-sm text-on-surface/70">Ready for dispatch</p>
          </div>
          <span className="inline-flex rounded-full border border-secondary/40 bg-secondary/10 px-3 py-1 font-label text-label-md text-secondary">
            Ready
          </span>
        </div>
        <button
          type="button"
          disabled={pending}
          className="btn-primary mt-4 px-3 py-2 text-label-md"
          onClick={() => void onCreate(row.fulfilment.fulfilmentId)}
        >
          Create delivery
        </button>
      </article>
    );
  }

  const status = asStatus(row.item.status);
  const copy = statusCopy[status];
  const amount = moneyLabel(row.item.amountDueMinor);
  return (
    <article className="card p-gutter-md">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-headline text-title-md">{row.item.orderNumber}</p>
          <p className="mt-1 font-body text-body-md text-on-surface">
            {row.item.recipientName}
            {row.item.city ? ` · ${row.item.city}` : ""}
          </p>
          {row.item.line1 && <p className="mt-1 font-body text-body-sm text-on-surface/70">{row.item.line1}</p>}
        </div>
        <StatusBadge status={status} />
      </div>
      <div className="mt-3 flex flex-wrap gap-2 font-body text-body-sm text-on-surface/80">
        {row.item.paymentMethod === "COD" && amount && <span>Collect {amount}</span>}
        {row.item.paymentMethod && row.item.paymentMethod !== "COD" && <span>Paid online</span>}
        {canManageQueue && row.item.driverName && <span>Driver {row.item.driverName}</span>}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {row.item.phone && (
          <a
            href={telHref(row.item.phone)}
            className="rounded border border-outline bg-surface px-3 py-2 font-label text-label-md text-on-surface"
          >
            Call
          </a>
        )}
        <a
          href={mapsHref([row.item.line1, row.item.city])}
          target="_blank"
          rel="noreferrer"
          className="rounded border border-outline bg-surface px-3 py-2 font-label text-label-md text-on-surface"
        >
          Maps
        </a>
        <button
          type="button"
          className="rounded border border-outline bg-surface px-3 py-2 font-label text-label-md text-on-surface"
          onClick={() => void onOpen(row.item.deliveryId)}
        >
          {canManageQueue && status === "PENDING_ASSIGNMENT" ? "Assign driver" : "View details"}
        </button>
        {status === "ASSIGNED" && (
          <button
            type="button"
            disabled={pending}
            className="btn-primary px-3 py-2 text-label-md"
            onClick={() => onDispatch(row.item.deliveryId)}
          >
            {copy.nextAction}
          </button>
        )}
        {status === "OUT_FOR_DELIVERY" && (
          <button
            type="button"
            className="btn-primary px-3 py-2 text-label-md"
            onClick={() => void onOpen(row.item.deliveryId)}
          >
            {copy.nextAction}
          </button>
        )}
      </div>
    </article>
  );
}

function StatusBadge({ status }: { status: DeliveryStatus }) {
  const copy = statusCopy[status];
  return (
    <span className={`inline-flex w-fit rounded-full px-3 py-1 font-label text-label-md ${copy.className}`}>{copy.label}</span>
  );
}

const SMS_STATUS_POLL_MS = 10_000;
const SMS_STATUS_POLLS = 6;

/** Follows the latest OTP text until the carrier confirms or rejects it, or we stop waiting. */
function useSmsStatus(detail: Delivery): OtpStatus["sms"] | null {
  const [status, setStatus] = useState<OtpStatus["sms"] | null>(null);
  const { deliveryId, codOtpExpiresAt } = detail;
  const watching = detail.status === "OUT_FOR_DELIVERY" && detail.otpSmsSent;

  useEffect(() => {
    setStatus(null);
    if (!watching) {
      return;
    }
    let stopped = false;
    let timer: number | undefined;
    async function check(pollsLeft: number) {
      let next: OtpStatus["sms"] = "UNKNOWN";
      try {
        next = (await getDeliveryOtpStatus(deliveryId)).sms;
      } catch {
        // Treat a failed lookup as not confirmed yet.
      }
      if (stopped) {
        return;
      }
      setStatus(next);
      if ((next === "PENDING" || next === "UNKNOWN") && pollsLeft > 1) {
        timer = window.setTimeout(() => void check(pollsLeft - 1), SMS_STATUS_POLL_MS);
      }
    }
    void check(SMS_STATUS_POLLS);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
    // codOtpExpiresAt changes with every new code, which restarts the check.
  }, [deliveryId, codOtpExpiresAt, watching]);

  return status;
}

function useSecondsUntil(at: string | null) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const remaining = () => (at ? Math.max(0, Math.ceil((new Date(at).getTime() - Date.now()) / 1000)) : 0);
    setSeconds(remaining());
    if (remaining() === 0) {
      return;
    }
    const timer = window.setInterval(() => {
      const next = remaining();
      setSeconds(next);
      if (next === 0) {
        window.clearInterval(timer);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [at]);
  return seconds;
}

function otpMessage(detail: Delivery, sms: OtpStatus["sms"] | null, canManageQueue: boolean) {
  if (detail.codOtpCode) {
    return "Call the customer and read them this code. Any earlier code no longer works.";
  }
  if (!detail.codOtpSent) {
    return "No code has been created yet. Use Resend OTP to send one to the customer.";
  }
  const fallback = canManageQueue
    ? "Resend it, or get a code to read out to the customer."
    : "Resend it, or ask the store to give the customer a code.";
  if (detail.otpSmsSent && sms !== "FAILED") {
    const where = detail.codOtpEmailed ? "phone and email" : "phone";
    const confirmed = sms === "DELIVERED" ? "" : " The text is not confirmed as delivered yet.";
    return `Ask the customer for the 6-digit code sent to their ${where}, then enter it here.${confirmed}`;
  }
  if (detail.codOtpEmailed) {
    return "Ask the customer for the 6-digit code sent to their email, then enter it here.";
  }
  return detail.otpSmsSent
    ? `The text could not be delivered. ${fallback}`
    : `The current code has not been sent by text or email. ${fallback}`;
}

function DeliveryDetailsModal({
  detail,
  drivers,
  otp,
  cashCollected,
  failReason,
  confirmFail,
  pending,
  canManageQueue,
  error,
  onOtpChange,
  onCashCollectedChange,
  onFailReasonChange,
  onConfirmFailChange,
  onClose,
  onAssign,
  onDispatch,
  onFail,
  onCompleteWithOtp,
  onResendOtp,
  onIssueStoreOtp,
}: {
  detail: Delivery;
  drivers: DeliveryDriver[];
  otp: string;
  cashCollected: boolean;
  failReason: string;
  confirmFail: boolean;
  pending: boolean;
  canManageQueue: boolean;
  error: string | null;
  onOtpChange: (value: string) => void;
  onCashCollectedChange: (value: boolean) => void;
  onFailReasonChange: (value: string) => void;
  onConfirmFailChange: (value: boolean) => void;
  onClose: () => void;
  onAssign: (event: FormEvent<HTMLFormElement>) => void;
  onDispatch: () => void;
  onFail: () => void;
  onCompleteWithOtp: (event: FormEvent<HTMLFormElement>) => void;
  onResendOtp: () => void;
  onIssueStoreOtp: () => void;
}) {
  const smsStatus = useSmsStatus(detail);
  const resendWait = useSecondsUntil(detail.otpResendAvailableAt);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const status = asStatus(detail.status);
  const amount = moneyLabel(detail.amountDueMinor);
  const canAssign = canManageQueue && (detail.status === "PENDING_ASSIGNMENT" || detail.status === "ASSIGNED");
  const canFail = detail.status === "ASSIGNED" || detail.status === "OUT_FOR_DELIVERY";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
      <button type="button" aria-label="Close delivery details" className="absolute inset-0 bg-ink/45" onClick={onClose} />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="delivery-details-title"
        className="relative z-10 flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-outline bg-surface-card shadow-drawer"
      >
        <div className="flex items-start justify-between gap-3 border-b border-outline px-5 py-4 sm:px-6">
          <div>
            <p className="font-label text-label-md uppercase tracking-[0.08em] text-on-surface/70">Delivery details</p>
            <h2 id="delivery-details-title" className="mt-1 font-headline text-headline-sm text-on-surface">
              {detail.orderNumber}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-outline text-xl text-muted hover:border-primary hover:text-primary"
          >
            ×
          </button>
        </div>

        <div className="overflow-y-auto px-5 py-5 sm:px-6">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={status} />
            {detail.driverName && (
              <span className="font-body text-body-md text-on-surface">Driver {detail.driverName}</span>
            )}
          </div>
          <p className="mt-3 font-body text-body-md text-on-surface">{statusCopy[status].hint}</p>
          <p className="mt-3 font-body text-body-md text-on-surface">
            Pay by {detail.paymentMethod === "COD" ? "cash on delivery" : detail.paymentMethod ?? "—"}
            {detail.paymentMethod === "COD" && amount ? ` · collect ${amount}` : ""}
          </p>
          <div className="mt-4 rounded-xl border border-outline bg-surface px-4 py-3">
            <p className="font-label text-label-md text-on-surface">Deliver to</p>
            <p className="mt-1 font-body text-body-md text-on-surface">
              {detail.address.recipientName}
              <br />
              {detail.address.line1}
              {detail.address.line2 ? `, ${detail.address.line2}` : ""}
              <br />
              {detail.address.city}, {detail.address.region} {detail.address.postalCode}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {detail.address.phone && (
                <a
                  href={telHref(detail.address.phone)}
                  className="rounded border border-outline bg-surface-card px-3 py-2 font-label text-label-md"
                >
                  Call {detail.address.phone}
                </a>
              )}
              <a
                href={mapsHref([
                  detail.address.line1,
                  detail.address.line2,
                  detail.address.city,
                  detail.address.region,
                  detail.address.postalCode,
                ])}
                target="_blank"
                rel="noreferrer"
                className="rounded border border-outline bg-surface-card px-3 py-2 font-label text-label-md"
              >
                Open maps
              </a>
            </div>
          </div>

          {detail.lines.length > 0 && (
            <div className="mt-4 rounded-xl border border-outline bg-surface px-4 py-3">
              <p className="font-label text-label-md text-on-surface">Packed items</p>
              <ul className="mt-2 flex flex-col gap-1">
                {detail.lines.map((line) => (
                  <li key={`${line.sku}-${line.productName}`} className="font-body text-body-md text-on-surface">
                    {line.quantity} × {line.productName}
                    {line.variantLabel ? ` · ${line.variantLabel}` : ""}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {detail.failureReason && (
            <p className="mt-3 font-body text-label-md text-secondary">Failed: {detail.failureReason}</p>
          )}
          {error && (
            <p className="mt-3 rounded-xl border border-outline bg-surface px-4 py-3 font-body text-body-md" role="alert">
              {error}
            </p>
          )}

          {canAssign && (
            <form onSubmit={onAssign} className="mt-5 flex flex-col gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface">
                  {detail.status === "ASSIGNED" ? "Reassign delivery staff" : "Assign delivery staff"}
                </span>
                <select name="driverUserId" required defaultValue={detail.driverUserId ?? ""} className="field">
                  <option value="" disabled>
                    {drivers.length === 0 ? "No delivery staff yet — create one under Staff & roles" : "Choose a driver"}
                  </option>
                  {drivers.map((driver) => (
                    <option key={driver.userId} value={driver.userId}>
                      {driver.displayName} · {driver.email}
                    </option>
                  ))}
                </select>
              </label>
              <button type="submit" disabled={pending || drivers.length === 0} className="btn-primary w-fit px-4 py-2 text-label-md">
                {detail.status === "ASSIGNED" ? "Reassign driver" : "Assign driver"}
              </button>
            </form>
          )}

          <div className="mt-5 flex flex-wrap gap-2">
            {detail.status === "ASSIGNED" && (
              <button type="button" disabled={pending} onClick={onDispatch} className="btn-primary px-3 py-2 text-label-md">
                Mark out for delivery
              </button>
            )}
            {canFail && !confirmFail && (
              <button
                type="button"
                disabled={pending}
                onClick={() => onConfirmFailChange(true)}
                className="rounded border border-outline px-3 py-2 font-body text-label-md disabled:opacity-50"
              >
                Mark failed
              </button>
            )}
          </div>

          {canFail && confirmFail && (
            <div className="mt-4 flex flex-col gap-3 rounded-xl border border-outline bg-surface p-4">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface">Fail reason</span>
                <input
                  value={failReason}
                  onChange={(event) => onFailReasonChange(event.target.value)}
                  className="field"
                  maxLength={255}
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={pending || !failReason.trim()}
                  onClick={onFail}
                  className="btn-primary px-3 py-2 text-label-md"
                >
                  Confirm failed stop
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => onConfirmFailChange(false)}
                  className="rounded border border-outline px-3 py-2 font-label text-label-md"
                >
                  Keep stop open
                </button>
              </div>
            </div>
          )}

          {detail.status === "OUT_FOR_DELIVERY" && (
            <form onSubmit={onCompleteWithOtp} className="mt-5 flex flex-col gap-3 rounded-xl border border-outline bg-surface p-4">
              <div>
                <h3 className="font-headline text-title-md text-on-surface">Confirm handover</h3>
                <p className="mt-1 font-body text-body-md text-on-surface/80">
                  {otpMessage(detail, smsStatus, canManageQueue)}
                </p>
                {detail.cashCollectedRequired && (
                  <p className="mt-2 font-body text-body-md text-on-surface">
                    Cash on delivery — collect {amount ?? "the payment"} before handing over the order.
                  </p>
                )}
                {detail.codOtpCode && (
                  <p className="mt-2 font-mono text-title-md tracking-[0.2em] text-primary">Code {detail.codOtpCode}</p>
                )}
                {detail.codOtpExpiresAt && (
                  <p className="mt-1 font-body text-body-sm text-on-surface/70">
                    Code expires at {new Date(detail.codOtpExpiresAt).toLocaleString()}
                  </p>
                )}
                <p className="mt-1 font-body text-body-sm text-on-surface/70">
                  {detail.otpAttemptsRemaining} OTP {detail.otpAttemptsRemaining === 1 ? "attempt" : "attempts"} left
                </p>
              </div>
              {detail.cashCollectedRequired && (
                <label className="flex items-start gap-3 rounded-lg border border-outline bg-surface-card px-3 py-3">
                  <input
                    type="checkbox"
                    checked={cashCollected}
                    onChange={(event) => onCashCollectedChange(event.target.checked)}
                    className="mt-1 h-4 w-4 accent-primary"
                  />
                  <span className="font-body text-body-md text-on-surface">
                    I received the cash payment from the customer
                  </span>
                </label>
              )}
              <div className="flex flex-wrap items-end gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-on-surface">Customer OTP</span>
                  <input
                    value={otp}
                    onChange={(event) => onOtpChange(event.target.value.replace(/\D/g, "").slice(0, 6))}
                    inputMode="numeric"
                    pattern="\d{6}"
                    maxLength={6}
                    required
                    className="field w-36 font-mono tracking-[0.2em]"
                    placeholder="Enter 6 digits"
                    autoComplete="one-time-code"
                  />
                </label>
                <button
                  type="submit"
                  disabled={
                    pending ||
                    otp.trim().length !== 6 ||
                    (detail.cashCollectedRequired && !cashCollected)
                  }
                  className="btn-primary px-4 py-2 text-label-md"
                >
                  Mark delivered
                </button>
                <button
                  type="button"
                  disabled={pending || resendWait > 0 || detail.otpResendsRemaining === 0}
                  onClick={onResendOtp}
                  className="rounded border border-outline px-3 py-2 font-label text-label-md disabled:opacity-50"
                >
                  {detail.otpResendsRemaining === 0
                    ? "No resends left"
                    : resendWait > 0
                      ? `Resend OTP in ${resendWait}s`
                      : "Resend OTP"}
                </button>
                {canManageQueue && (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={onIssueStoreOtp}
                    className="rounded border border-outline px-3 py-2 font-label text-label-md disabled:opacity-50"
                  >
                    Get a code to read out
                  </button>
                )}
              </div>
            </form>
          )}

          {detail.attempts.length > 0 && (
            <div className="mt-4 rounded-xl border border-outline bg-surface px-4 py-3">
              <p className="font-label text-label-md text-on-surface">Attempt history</p>
              <ul className="mt-2 flex flex-col gap-1">
                {detail.attempts.map((attempt) => (
                  <li key={`${attempt.outcome}-${attempt.attemptedAt}`} className="font-body text-body-sm text-on-surface/80">
                    {attempt.outcome}
                    {attempt.note ? ` · ${attempt.note}` : ""}
                    {` · ${new Date(attempt.attemptedAt).toLocaleString()}`}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
