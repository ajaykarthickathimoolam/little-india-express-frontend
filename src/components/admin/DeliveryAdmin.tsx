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
  listDeliveries,
  listDeliveryDrivers,
  listFulfilments,
  resendDeliveryOtp,
  type Delivery,
  type DeliveryDriver,
  type DeliverySummary,
  type FulfilmentSummary,
} from "@/lib/api";
import { useAdminLoader } from "@/lib/admin-session";
import { AdminTableSkeleton } from "@/components/ui/Skeleton";
import type { Session } from "@/lib/session";

type DeliveryStatus = "PENDING_ASSIGNMENT" | "ASSIGNED" | "OUT_FOR_DELIVERY" | "DELIVERED" | "FAILED";
type QueueFilter = "" | "READY" | DeliveryStatus;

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
    hint: "At the door, enter the customer's phone OTP. For cash-on-delivery, collect cash first, then mark delivered.",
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

export function DeliveryAdmin() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState<FulfilmentSummary[]>([]);
  const [items, setItems] = useState<DeliverySummary[]>([]);
  const [drivers, setDrivers] = useState<DeliveryDriver[]>([]);
  const [driverFilter, setDriverFilter] = useState("");
  const [detail, setDetail] = useState<Delivery | null>(null);
  const [otp, setOtp] = useState("");
  const [cashCollected, setCashCollected] = useState(false);
  const [filter, setFilter] = useState<QueueFilter>("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const isAdmin = Boolean(session?.roles.includes("ADMIN"));
  const canOperate = Boolean(session?.roles.includes("ADMIN") || session?.roles.includes("DELIVERY"));
  const canManageQueue = isAdmin;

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

  const visibleFilters = useMemo(
    () => (canManageQueue ? statusFilters : statusFilters.filter((item) => item.value !== "READY")),
    [canManageQueue]
  );

  const rows = useMemo(() => {
    const showReady = canManageQueue && !driverFilter;
    const readyRows: QueueRow[] = showReady
      ? waitingReady.map((fulfilment) => ({ kind: "ready", fulfilment }))
      : [];
    const deliveryRows: QueueRow[] = items.map((item) => ({ kind: "delivery", item }));

    if (filter === "READY") {
      return readyRows;
    }
    if (filter === "") {
      return [...readyRows, ...deliveryRows];
    }
    return deliveryRows.filter((row) => row.kind === "delivery" && row.item.status === filter);
  }, [canManageQueue, driverFilter, filter, items, waitingReady]);

  async function open(id: string) {
    setPending(true);
    setError(null);
    try {
      let next = await getDelivery(id);
      // When SMTP is off, reopen/resend so the handover code is visible in admin.
      if (
        next.status === "OUT_FOR_DELIVERY" &&
        next.codOtpRequired &&
        next.codOtpSent &&
        !next.codOtpEmailed &&
        !next.codOtpCode
      ) {
        next = await resendDeliveryOtp(next.deliveryId);
      }
      setDetail(next);
      setOtp(next.codOtpCode ?? "");
      setCashCollected(false);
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
      if (next.codOtpCode) {
        setOtp(next.codOtpCode);
      }
      await refresh();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "That action failed.");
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

  function nextStep(item: DeliverySummary): (() => Promise<Delivery>) | "open" | null {
    const status = asStatus(item.status);
    if (status === "ASSIGNED") {
      return () => dispatchDelivery(item.deliveryId);
    }
    if (status === "OUT_FOR_DELIVERY") {
      return "open";
    }
    return null;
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
    setOtp("");
    setCashCollected(false);
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header>
        <h1 className="font-headline text-headline-lg text-on-surface">Delivery</h1>
        <p className="mt-2 max-w-prose font-body text-body-lg text-on-surface/80">
          {canManageQueue
            ? "Packed orders that are ready for dispatch wait here. Create the delivery, assign a delivery staff account, then mark out for delivery. At the door the driver must enter the customer's phone OTP. For cash-on-delivery, collect cash first, then mark delivered."
            : "Only stops assigned to your account appear here. At the door enter the customer's phone OTP to mark delivered. For cash-on-delivery, collect cash first, confirm it, then mark delivered."}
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
                    filter === item.value
                      ? "border-primary bg-primary text-on-primary"
                      : "border-outline bg-surface-card hover:border-primary"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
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
          </div>

          {detail && (
            <DeliveryDetailsModal
              detail={detail}
              drivers={drivers}
              otp={otp}
              cashCollected={cashCollected}
              pending={pending}
              canManageQueue={canManageQueue}
              error={error}
              onOtpChange={setOtp}
              onCashCollectedChange={setCashCollected}
              onClose={() => {
                setDetail(null);
                setOtp("");
                setCashCollected(false);
              }}
              onAssign={onAssign}
              onDispatch={() => void run(() => dispatchDelivery(detail.deliveryId))}
              onFail={() => void run(() => failDelivery(detail.deliveryId, "Customer not available"))}
              onCompleteWithOtp={onCompleteWithOtp}
              onResendOtp={() => void run(() => resendDeliveryOtp(detail.deliveryId))}
            />
          )}

          {pending && rows.length === 0 && <AdminTableSkeleton />}
          {rows.length === 0 && !pending && (
            <p className="card p-gutter-md font-body text-body-md text-on-surface/80">
              {canManageQueue && (filter === "READY" || filter === "")
                ? "No orders are ready for dispatch yet. Mark a fulfilment ready for delivery first."
                : "No deliveries in this view yet."}
            </p>
          )}

          {rows.length > 0 && (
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
                    const action = nextStep(row.item);
                    return (
                      <tr
                        key={row.item.deliveryId}
                        className={detail?.deliveryId === row.item.deliveryId ? "is-selected" : undefined}
                      >
                        <td className="font-headline text-title-md">{row.item.orderNumber}</td>
                        <td>
                          <StatusBadge status={status} />
                        </td>
                        <td>
                          {row.item.recipientName}, {row.item.city}
                        </td>
                        <td>
                          {row.item.driverName ? (
                            <span className="font-body text-body-md text-on-surface">{row.item.driverName}</span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="actions">
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              className="rounded border border-outline bg-surface px-3 py-1.5 font-label text-label-md text-on-surface hover:border-primary"
                              onClick={() => void open(row.item.deliveryId)}
                            >
                              {canManageQueue && status === "PENDING_ASSIGNMENT" ? "Assign driver" : "View details"}
                            </button>
                            {action === "open" && copy.nextAction && (
                              <button
                                type="button"
                                className="btn-primary px-3 py-1.5 text-label-md"
                                onClick={() => void open(row.item.deliveryId)}
                              >
                                {copy.nextAction}
                              </button>
                            )}
                            {typeof action === "function" && copy.nextAction && (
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

function StatusBadge({ status }: { status: DeliveryStatus }) {
  const copy = statusCopy[status];
  return (
    <span className={`inline-flex w-fit rounded-full px-3 py-1 font-label text-label-md ${copy.className}`}>{copy.label}</span>
  );
}

function DeliveryDetailsModal({
  detail,
  drivers,
  otp,
  cashCollected,
  pending,
  canManageQueue,
  error,
  onOtpChange,
  onCashCollectedChange,
  onClose,
  onAssign,
  onDispatch,
  onFail,
  onCompleteWithOtp,
  onResendOtp,
}: {
  detail: Delivery;
  drivers: DeliveryDriver[];
  otp: string;
  cashCollected: boolean;
  pending: boolean;
  canManageQueue: boolean;
  error: string | null;
  onOtpChange: (value: string) => void;
  onCashCollectedChange: (value: boolean) => void;
  onClose: () => void;
  onAssign: (event: FormEvent<HTMLFormElement>) => void;
  onDispatch: () => void;
  onFail: () => void;
  onCompleteWithOtp: (event: FormEvent<HTMLFormElement>) => void;
  onResendOtp: () => void;
}) {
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
            {detail.address.phone && (
              <p className="mt-2 font-body text-body-md text-on-surface">Phone {detail.address.phone}</p>
            )}
          </div>
          {detail.failureReason && (
            <p className="mt-3 font-body text-label-md text-secondary">Failed: {detail.failureReason}</p>
          )}
          {error && (
            <p className="mt-3 rounded-xl border border-outline bg-surface px-4 py-3 font-body text-body-md" role="alert">
              {error}
            </p>
          )}

          {canManageQueue && detail.status === "PENDING_ASSIGNMENT" && (
            <form onSubmit={onAssign} className="mt-5 flex flex-col gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-on-surface">Assign delivery staff</span>
                <select name="driverUserId" required defaultValue="" className="field">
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
                Assign driver
              </button>
            </form>
          )}

          <div className="mt-5 flex flex-wrap gap-2">
            {detail.status === "ASSIGNED" && (
              <button type="button" disabled={pending} onClick={onDispatch} className="btn-primary px-3 py-2 text-label-md">
                Mark out for delivery
              </button>
            )}
            {detail.status === "OUT_FOR_DELIVERY" && (
              <button
                type="button"
                disabled={pending}
                onClick={onFail}
                className="rounded border border-outline px-3 py-2 font-body text-label-md disabled:opacity-50"
              >
                Mark failed
              </button>
            )}
          </div>

          {detail.status === "OUT_FOR_DELIVERY" && (
            <form onSubmit={onCompleteWithOtp} className="mt-5 flex flex-col gap-3 rounded-xl border border-outline bg-surface p-4">
              <div>
                <h3 className="font-headline text-title-md text-on-surface">Confirm handover</h3>
                <p className="mt-1 font-body text-body-md text-on-surface/80">
                  {detail.otpSmsSent
                    ? "Ask the customer for the 6-digit code sent to their phone, then enter it here."
                    : detail.codOtpEmailed
                      ? "Ask the customer for the 6-digit code sent to their email, then enter it here."
                      : detail.codOtpCode
                        ? "SMS/email are off locally. Use the code below for this handover (production sends it to the customer phone)."
                        : detail.codOtpSent
                          ? "OTP was generated. Click Resend OTP to show the code here when SMS/email are off."
                          : "Click Resend OTP to generate a handover code for the customer phone."}
                </p>
                {detail.cashCollectedRequired && (
                  <p className="mt-2 font-body text-body-md text-on-surface">
                    Cash on delivery — collect payment before handing over the order.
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
                  disabled={pending}
                  onClick={onResendOtp}
                  className="rounded border border-outline px-3 py-2 font-label text-label-md disabled:opacity-50"
                >
                  Resend OTP
                </button>
              </div>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
