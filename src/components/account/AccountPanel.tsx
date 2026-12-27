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
import { peekPendingAdd, safeNextPath, signInHref, takePendingAdd, type PendingAdd } from "@/lib/auth-redirect";
import { notifyCartChanged, openBasket } from "@/lib/cart-events";
import { formatCents } from "@/lib/money";
import { clearSession, readSession, saveSession, type Session } from "@/lib/session";
import { AccountSkeleton } from "@/components/ui/Skeleton";
import { SaffronWave } from "@/components/ui/FlagWaves";

type AuthTab = "signin" | "register";

export function AccountPanel({
  nextPath = null,
  mode = "account",
}: {
  nextPath?: string | null;
  mode?: "account" | "login";
}) {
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
      if (mode === "account") {
        router.replace(signInHref(nextPath ?? "/account"));
      }
      return;
    }
    if (mode === "login") {
      const next = safeNextPath(nextPath);
      router.replace(next && next !== "/login" ? next : "/account");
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
  }, [mode, nextPath, router]);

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
    if (next && next !== "/account" && next !== "/login") {
      router.push(next);
      if (pendingItem) {
        window.setTimeout(() => openBasket(), 400);
      }
      return;
    }
    if (mode === "login") {
      router.push("/account");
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
    router.push("/login");
  }

  if (!ready) {
    return <AccountSkeleton />;
  }

  if (!session) {
    if (mode === "account") {
      return (
        <div className="page-shell">
          <AccountSkeleton />
        </div>
      );
    }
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
        <AccountSkeleton />
      </div>
    );
  }

  const firstName = profile.fullName.split(" ")[0] ?? profile.fullName;
  const initial = (profile.fullName.trim().charAt(0) || "L").toUpperCase();

  return (
    <div className="page-shell">
      <div className="grid gap-8 lg:grid-cols-[16rem_1fr]">
        <aside className="card h-fit p-4">
          <div className="flex items-center gap-3 px-2 py-2">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary font-display text-title-lg text-on-primary">
              {initial}
            </span>
            <div>
              <p className="font-headline text-title-md text-navy">{profile.fullName}</p>
              <p className="font-body text-body-sm text-muted">{profile.email}</p>
            </div>
          </div>
          <nav className="mt-4 flex flex-col gap-1">
            <Link href="/account" className="rounded-md bg-primary/10 px-3 py-2 font-label text-label-lg text-primary">
              My Profile
            </Link>
            <Link href="/orders" className="rounded-md px-3 py-2 font-label text-label-lg text-navy hover:bg-surface">
              My Orders
            </Link>
            <Link href="/track" className="rounded-md px-3 py-2 font-label text-label-lg text-navy hover:bg-surface">
              Track Order
            </Link>
            <Link href="/groceries" className="rounded-md px-3 py-2 font-label text-label-lg text-navy hover:bg-surface">
              Shop
            </Link>
            <button type="button" onClick={onSignOut} className="rounded-md px-3 py-2 text-left font-label text-label-lg text-navy hover:bg-surface">
              Logout
            </button>
          </nav>
        </aside>

        <div className="flex flex-col gap-6">
          <header>
            <h1 className="font-headline text-headline-lg text-navy">Hello, {firstName}</h1>
            <p className="mt-1 font-body text-body-md text-muted">Manage your profile, addresses, and recent orders.</p>
          </header>

          {error && (
            <p className="card px-4 py-3 font-body text-body-md" role="alert">
              {error}
            </p>
          )}
          {notice && (
            <p className="card px-4 py-3 font-body text-body-md text-primary" role="status">
              {notice}
            </p>
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            <form onSubmit={onProfile} className="card flex flex-col gap-4 p-6">
              <h2 className="font-headline text-headline-sm text-navy">Profile</h2>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">Full name</span>
                <input name="fullName" defaultValue={profile.fullName} required className="field" />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">Phone</span>
                <input name="phone" type="tel" autoComplete="tel" defaultValue={profile.phone ?? ""} required maxLength={32} className="field" placeholder="441 555 0100" />
                <span className="font-body text-body-sm text-muted">We send your delivery code here.</span>
              </label>
              <p className="font-body text-body-sm text-muted">Email stays on this account: {profile.email}</p>
              <button type="submit" disabled={pending} className="btn-primary w-fit">
                Save profile
              </button>
            </form>

            <section className="card flex flex-col gap-4 p-6">
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-headline text-headline-sm text-navy">Addresses</h2>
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
                  <li key={address.addressId} className="flex items-start justify-between gap-3 rounded-md bg-surface px-4 py-4">
                    <p className="font-body text-body-md">
                      {address.line1}
                      {address.line2 ? `, ${address.line2}` : ""}
                      <span className="mt-0.5 block text-muted">
                        {address.city}, {address.region} {address.postalCode}
                      </span>
                    </p>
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
                <form onSubmit={onAddress} className="grid gap-3 rounded-md border border-dashed border-outline bg-surface p-4 md:grid-cols-2">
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
                    <button type="submit" disabled={pending} className="btn-primary">
                      Save address
                    </button>
                  </div>
                </form>
              )}
            </section>
          </div>

          <section className="card p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-headline text-headline-sm text-navy">My Orders</h2>
              <Link href="/orders" className="font-label text-label-md text-primary hover:underline">
                View All Orders
              </Link>
            </div>
            {orders.length === 0 ? (
              <p className="mt-4 font-body text-body-md text-muted">
                No orders yet.{" "}
                <Link href="/groceries" className="text-primary underline">
                  Shop the pantry
                </Link>
                .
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
      </div>
    </div>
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
    <div className="grid min-h-[calc(100vh-8rem)] lg:grid-cols-2">
      <section className="relative flex items-center justify-center overflow-hidden bg-white px-6 py-10 sm:px-12">
        <SaffronWave className="pointer-events-none absolute inset-x-0 top-0 h-11 w-full sm:h-14" />
        <div className="relative z-10 w-full max-w-md">
          <p className="eyebrow">Welcome to Little India Express</p>
          <h1 className="mt-2 font-headline text-headline-lg text-navy">Login to continue</h1>
          <div role="tablist" aria-label="Account forms" className="auth-tabs mt-6">
            <span className="auth-tabs-thumb" data-tab={tab} aria-hidden="true" />
            <button
              type="button"
              role="tab"
              aria-selected={tab === "signin"}
              onClick={() => onTab("signin")}
              className={tab === "signin" ? "text-on-primary" : "text-muted"}
            >
              Login
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "register"}
              onClick={() => onTab("register")}
              className={tab === "register" ? "text-on-primary" : "text-muted"}
            >
              Register
            </button>
          </div>

          {pendingAdd && (
            <p className="card mt-5 px-4 py-3 font-body text-body-md" role="status">
              Sign in to add <span className="font-title">{pendingAdd.productName}</span> ({pendingAdd.label}) to your cart.
            </p>
          )}
          {error && (
            <p className="card mt-5 px-4 py-3 font-body text-body-md" role="alert">
              {error}
            </p>
          )}

          {tab === "signin" ? (
            <form onSubmit={onLogin} className="mt-6 flex flex-col gap-4">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">Email Address</span>
                <input name="email" type="email" autoComplete="email" required className="field" placeholder="Enter your email" />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">Password</span>
                <input name="password" type="password" autoComplete="current-password" minLength={8} required className="field" placeholder="Enter your password" />
              </label>
              <button type="submit" disabled={pending} className="btn-primary mt-1 w-full">
                {pending ? "Signing in…" : "Login"}
              </button>
            </form>
          ) : (
            <form onSubmit={onRegister} className="mt-6 flex flex-col gap-4">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">Full name</span>
                <input name="fullName" autoComplete="name" required className="field" placeholder="Your name" />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">Email</span>
                <input name="email" type="email" autoComplete="email" required className="field" placeholder="you@email.com" />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">Phone</span>
                <input name="phone" type="tel" autoComplete="tel" required maxLength={32} className="field" placeholder="441 555 0100" />
                <span className="font-body text-body-sm text-muted">We send your delivery code here.</span>
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">Password</span>
                <input name="password" type="password" autoComplete="new-password" minLength={8} required className="field" />
                <span className="font-body text-body-sm text-muted">At least 8 characters.</span>
              </label>
              <button type="submit" disabled={pending} className="btn-primary mt-1 w-full">
                {pending ? "Creating…" : "Create account"}
              </button>
            </form>
          )}
        </div>
      </section>

      <section className="relative hidden overflow-hidden bg-navy lg:block">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/login-hero.jpg" alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="brand-photo-wash-up absolute inset-0" />
        <div className="relative flex h-full flex-col justify-end px-12 pb-16">
          <h2 className="max-w-md font-display text-display-lg-mobile text-white">
            Your Indian grocery,
            <span className="block text-saffron">delivered.</span>
          </h2>
        </div>
      </section>
    </div>
  );
}
