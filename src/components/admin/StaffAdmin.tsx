"use client";

import { FormEvent, useCallback, useState } from "react";
import {
  ApiError,
  assignStaffRole,
  createStaffUser,
  listRoles,
  listStaffUsers,
  revokeStaffRole,
  type RoleInfo,
  type StaffUser,
} from "@/lib/api";
import { useAdminLoader } from "@/lib/admin-session";
import { AdminTableSkeleton } from "@/components/ui/Skeleton";
import type { Session } from "@/lib/session";

const CREATABLE_ROLES = ["ADMIN", "DELIVERY"] as const;

export function StaffAdmin() {
  const [session, setSession] = useState<Session | null>(null);
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [roles, setRoles] = useState<RoleInfo[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const isAdmin = Boolean(session?.roles.includes("ADMIN"));

  const load = useCallback(async (next: Session | null) => {
    setSession(next);
    if (!next?.roles.includes("ADMIN")) {
      setUsers([]);
      setRoles([]);
      return;
    }
    setPending(true);
    setError(null);
    try {
      const [nextUsers, nextRoles] = await Promise.all([listStaffUsers(), listRoles()]);
      setUsers(nextUsers);
      setRoles(nextRoles);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Staff could not be loaded.");
    } finally {
      setPending(false);
    }
  }, []);

  useAdminLoader(load);

  async function onCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const email = String(data.get("email") || "").trim();
    const password = String(data.get("password") || "");
    const roleName = String(data.get("roleName") || "");
    if (!email || !password || !roleName) {
      return;
    }
    setPending(true);
    setError(null);
    setNotice(null);
    try {
      const created = await createStaffUser(email, password, roleName);
      setUsers((current) => [...current, created].sort((a, b) => a.email.localeCompare(b.email)));
      setNotice(`Created ${created.email} with role ${roleName}.`);
      form.reset();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not create that user.");
    } finally {
      setPending(false);
    }
  }

  async function onAssign(event: FormEvent<HTMLFormElement>, userId: string) {
    event.preventDefault();
    const roleName = String(new FormData(event.currentTarget).get("roleName") || "");
    if (!roleName) {
      return;
    }
    setPending(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await assignStaffRole(userId, roleName);
      setUsers((current) => current.map((user) => (user.userId === userId ? updated : user)));
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not assign that role.");
    } finally {
      setPending(false);
    }
  }

  async function onRevoke(userId: string, roleName: string) {
    setPending(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await revokeStaffRole(userId, roleName);
      const stillStaff = updated.roles.some((role) =>
        CREATABLE_ROLES.includes(role as (typeof CREATABLE_ROLES)[number])
      );
      setUsers((current) =>
        stillStaff
          ? current.map((user) => (user.userId === userId ? updated : user))
          : current.filter((user) => user.userId !== userId)
      );
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not revoke that role.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header>
        <h1 className="font-headline text-headline-lg">Staff &amp; roles</h1>
        <p className="mt-2 max-w-prose font-body text-body-lg text-on-surface/80">
          Create staff accounts and assign roles. Delivery users only see the Delivery workspace. The last ADMIN cannot
          be removed.
        </p>
      </header>
      {error && (
        <p className="card p-gutter-md font-body text-body-md" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="card p-gutter-md font-body text-body-md text-primary" role="status">
          {notice}
        </p>
      )}
      {isAdmin && (
        <>
          <section className="rounded-lg border border-outline bg-surface-card p-gutter-lg">
            <h2 className="font-headline text-title-md">Create user</h2>
            <p className="mt-1 font-body text-body-md text-on-surface/80">
              Add an ADMIN or DELIVERY account. Delivery people sign in here and only see deliveries.
            </p>
            <form onSubmit={(event) => void onCreate(event)} className="mt-4 flex flex-wrap items-end gap-3">
              <label className="flex min-w-[14rem] flex-1 flex-col gap-1">
                <span className="font-body text-label-md">Email</span>
                <input
                  name="email"
                  type="email"
                  required
                  className="rounded border border-outline bg-surface px-3 py-2 font-body text-body-md"
                  placeholder="driver@littleindiaexpress.local"
                />
              </label>
              <label className="flex min-w-[12rem] flex-1 flex-col gap-1">
                <span className="font-body text-label-md">Password</span>
                <input
                  name="password"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  className="rounded border border-outline bg-surface px-3 py-2 font-body text-body-md"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-body text-label-md">Role</span>
                <select
                  name="roleName"
                  required
                  defaultValue="DELIVERY"
                  className="rounded border border-outline bg-surface px-3 py-2 font-body text-body-md"
                >
                  {CREATABLE_ROLES.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
              </label>
              <button type="submit" disabled={pending} className="rounded bg-primary px-4 py-2 font-body text-label-md text-on-primary disabled:opacity-50">
                Create user
              </button>
            </form>
          </section>

          {pending && users.length === 0 ? (
            <AdminTableSkeleton />
          ) : users.length === 0 ? (
            <p className="card p-gutter-md font-body text-body-md text-on-surface/80">No staff users yet.</p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Email</th>
                    <th>Status</th>
                    <th>Roles</th>
                    <th className="w-px">What you can do</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => {
                    const staffRoles = user.roles.filter((role) =>
                      CREATABLE_ROLES.includes(role as (typeof CREATABLE_ROLES)[number])
                    );
                    const assignableRoles = roles.filter((role) => !staffRoles.includes(role.name));
                    return (
                      <tr key={user.userId}>
                        <td className="min-w-[16rem] font-headline text-title-md">{user.email}</td>
                        <td>
                          <span className="inline-flex w-fit rounded-full border border-outline/80 bg-surface px-3 py-1 font-label text-label-md">
                            {user.status}
                          </span>
                        </td>
                        <td>
                          <div className="flex flex-wrap gap-1.5">
                            {staffRoles.map((role) => (
                              <span
                                key={role}
                                className="inline-flex w-fit rounded-full border border-primary/30 bg-primary/10 px-3 py-1 font-label text-label-md text-primary"
                              >
                                {role}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="actions">
                          <div className="flex flex-wrap items-center gap-2">
                            {staffRoles.map((role) => (
                              <button
                                key={role}
                                type="button"
                                disabled={pending}
                                onClick={() => void onRevoke(user.userId, role)}
                                className="rounded border border-outline bg-surface px-3 py-1.5 font-label text-label-md hover:border-primary disabled:opacity-50"
                              >
                                Revoke {role}
                              </button>
                            ))}
                            {assignableRoles.length > 0 && (
                              <form
                                onSubmit={(event) => void onAssign(event, user.userId)}
                                className="flex items-center gap-2"
                              >
                                <select
                                  name="roleName"
                                  className="w-auto min-w-[8.5rem] rounded border border-outline bg-surface px-3 py-1.5 font-body text-body-md"
                                  required
                                  aria-label={`Assign role for ${user.email}`}
                                >
                                  <option value="">Select role</option>
                                  {assignableRoles.map((role) => (
                                    <option key={role.roleId} value={role.name}>
                                      {role.name}
                                    </option>
                                  ))}
                                </select>
                                <button type="submit" disabled={pending} className="btn-primary px-3 py-1.5 text-label-md">
                                  Assign
                                </button>
                              </form>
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
