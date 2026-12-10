"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import {
  ApiError,
  addAddress,
  addToCart,
  deleteAddress,
  getProfile,
  listAddresses,
  listMyOrders,
  loginAccount,
  registerAccount,
  updateProfile,
  type CustomerAddress,
  type CustomerProfile,
  type OrderSummary,
} from "@/lib/api";
import { peekPendingAdd, safeNextPath, takePendingAdd, type PendingAdd } from "@/lib/auth-redirect";
import { notifyCartChanged, openBasket } from "@/lib/cart-events";
import { formatCents } from "@/lib/money";
import { clearSession, readSession, saveSession, type Session } from "@/lib/session";

type AuthTab = "signin" | "register";

export function AccountPanel({ nextPath = null }: { nextPath?: string | null }) {
  const router = useRouter();
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<AuthTab>("signin");
  const [addingAddress, setAddingAddress] = useState(false);
  const [pendingAdd, setPendingAdd] = useState<PendingAdd | null>(null);

  useEffect(() => {
    setPendingAdd(peekPendingAdd());
    const current = readSession();
    if (!current) {
      setReady(true);
      return;
    }
    setSession(current);
    void loadAccount()
      .catch((caught: unknown) => {
        clearSession();
        setSession(null);
        setError(caught instanceof ApiError ? caught.message : "The account service could not be reached.");
      })
      .finally(() => setReady(true));
  }, []);

  async function loadAccount() {
    const [nextProfile, nextAddresses, nextOrders] = await Promise.all([
      getProfile(),
      listAddresses(),
      listMyOrders().catch(() => [] as OrderSummary[]),
    ]);
    setProfile(nextProfile);
    setAddresses(nextAddresses);
    setOrders(nextOrders.slice(0, 3));
    setAddingAddress(nextAddresses.length === 0);
  }

  async function run(action: () => Promise<void>) {
    setPending(true);
    setError(null);
    setNotice(null);
    try {
      await action();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "The account service could not be reached.");
    } finally {
      setPending(false);
    }
  }

  function remember(tokens: { accessToken: string; refreshToken: string }) {
    saveSession(tokens.accessToken, tokens.refreshToken);
    setSession(readSession());
  }

  function onRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void run(async () => {
      const tokens = await registerAccount(
        String(form.get("fullName")),
        String(form.get("email")),
        String(form.get("phone") ?? ""),
        String(form.get("password")),
      );
      remember(tokens);
      await finishAuth();
    });
  }

  function onLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void run(async () => {
      const tokens = await loginAccount(String(form.get("email")), String(form.get("password")));
      remember(tokens);
      await finishAuth();
    });
  }

  async function openAccount() {
    try {
      await loadAccount();
    } catch (caught) {
      clearSession();
      setSession(null);
      setProfile(null);
      throw caught;
    }
  }

  async function finishAuth() {
    await openAccount();
    const pendingItem = takePendingAdd();
    setPendingAdd(null);
    const next = safeNextPath(nextPath) ?? pendingItem?.returnTo ?? null;
    if (pendingItem) {
      try {
        await addToCart(pendingItem.variantId, 1);
        notifyCartChanged();
      } catch {
        /* signed in even if the item could not be added */
      }
    }
    if (next && next !== "/account") {
      router.push(next);
      if (pendingItem) {
        window.setTimeout(() => openBasket(), 400);
      }
    }
  }

  function onProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void run(async () => {
      const next = await updateProfile(String(form.get("fullName")), String(form.get("phone") ?? ""));
      setProfile(next);
      setNotice("Profile saved.");
    });
  }

  function onAddress(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    void run(async () => {
      const created = await addAddress({
        line1: String(data.get("line1")),
        line2: String(data.get("line2") ?? ""),
        city: String(data.get("city")),
        region: String(data.get("region")),
        postalCode: String(data.get("postalCode")),
      });
      setAddresses((current) => [...current, created]);
      form.reset();
      setAddingAddress(false);
      setNotice("Delivery address saved.");
    });
  }

  function onDelete(addressId: string) {
    void run(async () => {
      await deleteAddress(addressId);
      setAddresses((current) => {
        const next = current.filter((address) => address.addressId !== addressId);
        if (next.length === 0) {
          setAddingAddress(true);
        }
        return next;
      });
    });
  }

  function onSignOut() {
    clearSession();
    setSession(null);
    setProfile(null);
    setAddresses([]);
    setOrders([]);
    setError(null);
    setNotice(null);
    setTab("signin");
  }

  if (!ready) {
    return (
      <div className="page-shell">
        <div className="card h-48 animate-pulse bg-surface-card/80" />
      </div>
    );
  }

  if (!session) {
    return (
      <AuthGate
        tab={tab}
        pending={pending}
        pendingAdd={pendingAdd}
        error={error}
        onTab={setTab}
        onLogin={onLogin}
        onRegister={onRegister}
      />
    );
  }

  if (!profile) {
    return (
      <div className="page-shell">
        <p className="font-body text-body-md text-muted">Loading your account…</p>
      </div>
    );
  }

  const firstName = profile.fullName.split(" ")[0] ?? profile.fullName;
  const initial = (profile.fullName.trim().charAt(0) || "L").toUpperCase();

  return (
    <div className="page-shell">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary font-display text-headline-sm text-on-primary">
            {initial}
          </span>
          <div>
            <p className="eyebrow">Your account</p>
            <h1 className="mt-1 font-headline text-headline-lg text-primary">Hello, {firstName}.</h1>
            <p className="mt-1 font-body text-body-md text-muted">{profile.email}</p>
          </div>
        </div>
        <button type="button" onClick={onSignOut} className="btn-ghost">
          Sign out
        </button>
      </header>

      {error && (
        <p className="card px-4 py-3 font-body text-body-md" role="alert">
          <span className="mr-2 inline-flex rounded-full bg-gold px-2 py-0.5 font-label text-label-sm text-on-gold">Needs attention</span>
          {error}
        </p>
      )}
      {notice && (
        <p className="card px-4 py-3 font-body text-body-md text-primary" role="status">
          {notice}
        </p>
      )}

      <nav className="grid gap-3 sm:grid-cols-3">
        <Shortcut href="/orders" icon="receipt_long" label="Orders" hint="Past checkouts" />
        <Shortcut href="/track" icon="local_shipping" label="Track" hint="Live delivery" />
        <Shortcut href="/groceries" icon="grocery" label="Shop" hint="Fill the pantry" />
      </nav>

      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <form onSubmit={onProfile} className="card flex flex-col gap-4 p-6">
          <div>
            <p className="eyebrow">Details</p>
            <h2 className="mt-1 font-headline text-headline-sm">Profile</h2>
          </div>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md">Full name</span>
            <input name="fullName" defaultValue={profile.fullName} required className="field" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md">Phone</span>
            <input name="phone" defaultValue={profile.phone ?? ""} className="field" placeholder="Optional" />
          </label>
          <p className="font-body text-body-sm text-muted">Email stays on this account: {profile.email}</p>
          <div>
            <button type="submit" disabled={pending} className="btn-primary">
              Save profile
            </button>
          </div>
        </form>

        <section className="card flex flex-col gap-4 p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="eyebrow">Checkout</p>
              <h2 className="mt-1 font-headline text-headline-sm">Delivery addresses</h2>
            </div>
            {!addingAddress && (
              <button type="button" onClick={() => setAddingAddress(true)} className="btn-ghost px-3 py-1.5 text-label-md">
                Add
              </button>
            )}
          </div>
          {addresses.length === 0 && !addingAddress && (
            <p className="font-body text-body-md text-muted">No saved addresses yet. Add one before your next order.</p>
          )}
          <ul className="flex flex-col gap-3">
            {addresses.map((address) => (
              <li key={address.addressId} className="flex items-start justify-between gap-3 rounded-2xl bg-surface px-4 py-4">
                <div className="flex gap-3">
                  <span className="material-symbols-outlined mt-0.5 text-primary" aria-hidden="true">
                    location_on
                  </span>
                  <p className="font-body text-body-md">
                    {address.line1}
                    {address.line2 ? `, ${address.line2}` : ""}
                    <span className="mt-0.5 block text-muted">
                      {address.city}, {address.region} {address.postalCode}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onDelete(address.addressId)}
                  disabled={pending}
                  className="font-label text-label-md text-muted hover:text-alert disabled:opacity-50"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
          {addingAddress && (
            <form onSubmit={onAddress} className="grid gap-3 rounded-2xl border border-dashed border-outline bg-surface p-4 md:grid-cols-2">
              <label className="flex flex-col gap-1 md:col-span-2">
                <span className="font-label text-label-md">Street</span>
                <input name="line1" required className="field" placeholder="House number and street" />
              </label>
              <label className="flex flex-col gap-1 md:col-span-2">
                <span className="font-label text-label-md">Apartment, optional</span>
                <input name="line2" className="field" />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">City</span>
                <input name="city" required className="field" />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">Region</span>
                <input name="region" required className="field" />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">Postal code</span>
                <input name="postalCode" required className="field" />
              </label>
              <div className="flex items-end gap-2">
                {addresses.length > 0 && (
                  <button type="button" onClick={() => setAddingAddress(false)} className="btn-ghost px-4 py-2 text-label-md">
                    Cancel
                  </button>
                )}
                <button type="submit" disabled={pending} className="btn-gold">
                  Save address
                </button>
              </div>
            </form>
          )}
        </section>
      </div>

      <section className="card p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="eyebrow">History</p>
            <h2 className="mt-1 font-headline text-headline-sm">Recent orders</h2>
          </div>
          <Link href="/orders" className="font-label text-label-md text-primary hover:underline">
            View all
          </Link>
        </div>
        {orders.length === 0 ? (
          <p className="mt-4 font-body text-body-md text-muted">
            No orders yet.{" "}
            <Link href="/groceries" className="text-primary underline">
              Shop the pantry
            </Link>{" "}
            to place your first one.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-outline">
            {orders.map((order) => (
              <li key={order.orderId}>
                <Link href={`/orders/${order.orderId}`} className="flex flex-wrap items-center justify-between gap-3 py-4 hover:text-primary">
                  <div>
                    <p className="font-title text-title-md">{order.orderNumber}</p>
                    <p className="font-body text-body-sm text-muted">
                      {order.status} · {order.itemCount} items · {new Date(order.placedAt).toLocaleDateString()}
                    </p>
                  </div>
                  <p className="font-label text-title-md tabular-nums">{formatCents(order.totalMinor)}</p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Shortcut({ href, icon, label, hint }: { href: string; icon: string; label: string; hint: string }) {
  return (
    <Link href={href} className="card flex items-center gap-3 p-4 transition hover:border-primary">
      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-surface text-primary">
        <span className="material-symbols-outlined" aria-hidden="true">
          {icon}
        </span>
      </span>
      <span>
        <span className="block font-title text-title-md">{label}</span>
        <span className="block font-body text-body-sm text-muted">{hint}</span>
      </span>
    </Link>
  );
}

function AuthGate({
  tab,
  pending,
  pendingAdd,
  error,
  onTab,
  onLogin,
  onRegister,
}: {
  tab: AuthTab;
  pending: boolean;
  pendingAdd: PendingAdd | null;
  error: string | null;
  onTab: (tab: AuthTab) => void;
  onLogin: (event: FormEvent<HTMLFormElement>) => void;
  onRegister: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <div className="grid min-h-[calc(100vh-4.5rem)] lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-primary lg:block">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/hero-spices.jpg" alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-primary via-primary/50 to-primary/20" />
        <div className="relative flex h-full flex-col justify-end px-12 pb-16">
          <p className="eyebrow text-gold">Little India Express</p>
          <h1 className="mt-4 max-w-md font-display text-display-lg-mobile text-on-primary lg:text-[44px] lg:leading-tight">
            Your pantry,
            <span className="block text-gold">your way.</span>
          </h1>
          <p className="mt-4 max-w-md font-body text-body-lg text-on-primary/85">
            {pendingAdd
              ? `Sign in to add ${pendingAdd.productName} to your basket.`
              : "Sign in to save delivery addresses, track orders, and check out in a few taps."}
          </p>
        </div>
      </section>

      <section className="flex items-center justify-center bg-surface px-4 py-10 sm:px-10 sm:py-12">
        <div className="w-full max-w-md">
          <div className="grid min-h-[7.5rem]">
            <div className={`auth-copy-enter col-start-1 row-start-1 ${tab === "signin" ? "is-on" : "is-off"}`}>
              <p className="eyebrow">Welcome back</p>
              <h2 className="mt-2 font-headline text-headline-lg text-primary">Sign in to your account</h2>
              <p className="mt-2 font-body text-body-md text-muted">Use the email you registered with the store.</p>
            </div>
            <div className={`auth-copy-enter col-start-1 row-start-1 ${tab === "register" ? "is-on" : "is-off"}`}>
              <p className="eyebrow">Join the neighborhood</p>
              <h2 className="mt-2 font-headline text-headline-lg text-primary">Create a buyer account</h2>
              <p className="mt-2 font-body text-body-md text-muted">A few details now, faster checkout later.</p>
            </div>
          </div>

          <div role="tablist" aria-label="Account forms" className="auth-tabs mt-6">
            <span className="auth-tabs-thumb" data-tab={tab} aria-hidden="true" />
            <button
              type="button"
              role="tab"
              id="account-tab-signin"
              aria-selected={tab === "signin"}
              aria-controls="account-panel-signin"
              onClick={() => onTab("signin")}
              className={tab === "signin" ? "text-on-primary" : "text-muted"}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              id="account-tab-register"
              aria-selected={tab === "register"}
              aria-controls="account-panel-register"
              onClick={() => onTab("register")}
              className={tab === "register" ? "text-on-primary" : "text-muted"}
            >
              Create account
            </button>
          </div>

          {pendingAdd && (
            <p className="card mt-5 px-4 py-3 font-body text-body-md" role="status">
              Sign in to add <span className="font-title">{pendingAdd.productName}</span> ({pendingAdd.label}) to your basket.
            </p>
          )}

          {error && (
            <p className="card mt-5 px-4 py-3 font-body text-body-md" role="alert">
              {error}
            </p>
          )}

          <div className="auth-scene mt-6">
            <div className="auth-cube" data-face={tab}>
              <div className="auth-face auth-face-front">
                <form
                  id="account-panel-signin"
                  role="tabpanel"
                  aria-labelledby="account-tab-signin"
                  aria-hidden={tab !== "signin"}
                  inert={tab !== "signin"}
                  onSubmit={onLogin}
                  className="flex flex-col gap-4"
                >
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md">Email</span>
                    <input name="email" type="email" autoComplete="email" required className="field" placeholder="you@email.com" />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md">Password</span>
                    <input name="password" type="password" autoComplete="current-password" minLength={8} required className="field" />
                  </label>
                  <button type="submit" disabled={pending} className="btn-primary mt-1 w-full">
                    {pending ? "Signing in…" : "Sign in"}
                    <span aria-hidden="true">→</span>
                  </button>
                </form>
              </div>
              <div className="auth-face auth-face-right">
                <form
                  id="account-panel-register"
                  role="tabpanel"
                  aria-labelledby="account-tab-register"
                  aria-hidden={tab !== "register"}
                  inert={tab !== "register"}
                  onSubmit={onRegister}
                  className="flex flex-col gap-4"
                >
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md">Full name</span>
                    <input name="fullName" autoComplete="name" required className="field" placeholder="Your name" />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md">Email</span>
                    <input name="email" type="email" autoComplete="email" required className="field" placeholder="you@email.com" />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md">Phone, optional</span>
                    <input name="phone" autoComplete="tel" className="field" />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md">Password</span>
                    <input name="password" type="password" autoComplete="new-password" minLength={8} required className="field" />
                    <span className="font-body text-body-sm text-muted">At least 8 characters.</span>
                  </label>
                  <button type="submit" disabled={pending} className="btn-gold mt-1 w-full">
                    {pending ? "Creating…" : "Create account"}
                  </button>
                </form>
              </div>
            </div>
          </div>

          <p className="mt-8 text-center font-body text-body-sm text-muted">
            Want to browse first?{" "}
            <Link href="/groceries" className="text-primary underline">
              Shop the pantry
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
