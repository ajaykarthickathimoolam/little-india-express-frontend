"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { BrandMark } from "@/components/ui/BrandMark";
import { ApiError, loginAccount } from "@/lib/api";
import { adminHomeFor, canAccessAdminWorkspace, safeAdminNext } from "@/lib/admin-session";
import { clearSession, readSession, saveSession } from "@/lib/session";

export function AdminLoginPanel({ nextPath = null }: { nextPath?: string | null }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const session = readSession();
    if (canAccessAdminWorkspace(session)) {
      router.replace(safeAdminNext(nextPath, session));
    }
  }, [nextPath, router]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    void loginAccount(String(form.get("email")), String(form.get("password")))
      .then((tokens) => {
        saveSession(tokens.accessToken, tokens.refreshToken);
        const session = readSession();
        if (!canAccessAdminWorkspace(session)) {
          clearSession();
          setError("This account cannot open the store workspace.");
          return;
        }
        router.replace(safeAdminNext(nextPath, session) || adminHomeFor(session));
      })
      .catch((caught: unknown) => {
        setError(caught instanceof ApiError ? caught.message : "Sign-in could not be reached.");
      })
      .finally(() => setPending(false));
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_0.95fr]">
      <section className="relative hidden overflow-hidden bg-primary lg:block">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/hero-spices.jpg" alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-primary via-primary/70 to-primary/30" />
        <div className="relative flex h-full flex-col justify-between p-10 text-on-primary">
          <BrandMark href="/" light />
          <div>
            <p className="font-label text-label-sm uppercase tracking-[0.18em] text-gold">Store workspace</p>
            <h1 className="mt-4 max-w-md font-headline text-headline-lg text-on-primary">Sign in to run the store.</h1>
            <p className="mt-3 max-w-sm font-body text-body-lg text-on-primary/85">
              Owners manage the full shop here. Delivery staff only see their delivery queue.
            </p>
          </div>
        </div>
      </section>

      <section className="flex items-center justify-center bg-surface px-5 py-12 sm:px-10">
        <div className="w-full max-w-md">
          <div className="lg:hidden">
            <BrandMark href="/" />
          </div>
          <p className="eyebrow mt-8 lg:mt-0">Workspace sign in</p>
          <h2 className="mt-2 font-headline text-headline-lg text-primary">Welcome back</h2>
          <p className="mt-2 font-body text-body-lg text-on-surface">Use your staff email to open the workspace.</p>

          <form onSubmit={onSubmit} className="mt-8 flex flex-col gap-4">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface">Email address</span>
              <input name="email" type="email" defaultValue="admin@littleindiaexpress.local" required className="field" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface">Password</span>
              <input name="password" type="password" autoComplete="current-password" required className="field" />
            </label>
            {error && (
              <p className="card px-4 py-3 font-body text-body-md text-on-surface" role="alert">
                {error}
              </p>
            )}
            <button type="submit" disabled={pending} className="btn-primary">
              {pending ? "Signing in…" : "Sign in"}
              <span aria-hidden="true">→</span>
            </button>
          </form>

          <p className="mt-6 font-body text-body-sm text-muted">
            Local admin password is LocalAdmin1. It is only for this development database.
          </p>
          <p className="mt-4 font-body text-body-md">
            <Link href="/" className="font-label text-label-md text-primary hover:underline">
              ← Back to shop
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
