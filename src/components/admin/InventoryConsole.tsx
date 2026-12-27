"use client";

import { FormEvent, useCallback, useMemo, useState } from "react";
import { useAdminLoader } from "@/lib/admin-session";
import {
  ApiError,
  adminListProducts,
  getAvailabilities,
  receiveStock,
  type Product,
  type StockAvailability,
} from "@/lib/api";
import { AdminTableSkeleton } from "@/components/ui/Skeleton";
import type { Session } from "@/lib/session";

type StockRow = {
  productId: string;
  productName: string;
  productStatus: Product["status"];
  variantId: string;
  sku: string;
  label: string;
  stock: StockAvailability | null;
};

export function InventoryConsole() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [rows, setRows] = useState<StockRow[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [onHand, setOnHand] = useState(10);
  const [safetyStock, setSafetyStock] = useState(2);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const load = useCallback(async (session: Session | null) => {
    const admin = session?.roles.includes("ADMIN") ?? false;
    setIsAdmin(admin);
    setError(null);
    if (!admin) {
      setRows([]);
      setSelectedId(null);
      return;
    }
    setPending(true);
    try {
      setRows(await loadStockRows());
    } catch (caught) {
      setRows([]);
      setError(caught instanceof ApiError ? caught.message : "Inventory could not be loaded.");
    } finally {
      setPending(false);
    }
  }, []);

  useAdminLoader(load);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) {
      return rows;
    }
    return rows.filter((row) =>
      [row.productName, row.sku, row.label, row.variantId].some((value) => value.toLowerCase().includes(needle)),
    );
  }, [query, rows]);

  const selected = rows.find((row) => row.variantId === selectedId) ?? null;

  async function refresh() {
    setPending(true);
    setError(null);
    try {
      setRows(await loadStockRows());
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Inventory could not be loaded.");
    } finally {
      setPending(false);
    }
  }

  function onReceive(event: FormEvent) {
    event.preventDefault();
    if (!selected) {
      return;
    }
    setPending(true);
    setError(null);
    void (async () => {
      try {
        const stock = await receiveStock(selected.variantId, onHand, safetyStock);
        setRows((current) =>
          current.map((row) => (row.variantId === selected.variantId ? { ...row, stock } : row)),
        );
      } catch (caught) {
        setError(caught instanceof ApiError ? caught.message : "Stock could not be received.");
      } finally {
        setPending(false);
      }
    })();
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface">Inventory</h1>
          <p className="mt-2 max-w-prose font-body text-body-lg text-on-surface/80">
            Stock is tracked per pack size. Receive stock once for a pack, then watch on hand, reserved order holds, and
            what shoppers can still buy.
          </p>
        </div>
        {isAdmin && (
          <button type="button" onClick={() => void refresh()} disabled={pending} className="btn-ghost">
            Refresh
          </button>
        )}
      </header>

      {!isAdmin && (
        <p className="card p-gutter-md font-body text-body-md" role="status">
          Sign in as store staff to manage inventory.
        </p>
      )}

      {error && (
        <p className="card p-gutter-md font-body text-body-md" role="alert">
          <span className="mr-2 inline-flex rounded-full bg-secondary px-2 py-0.5 font-body text-label-sm text-on-secondary">
            Needs attention
          </span>
          {error}
        </p>
      )}

      {isAdmin && (
        <>
          <label className="flex max-w-md flex-col gap-1">
            <span className="font-label text-label-md text-on-surface">Search packs</span>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Product, SKU, or pack size"
              className="field"
            />
          </label>

          {pending && rows.length === 0 ? (
            <AdminTableSkeleton />
          ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Pack</th>
                  <th>SKU</th>
                  <th>On hand</th>
                  <th>Reserved</th>
                  <th>Safety</th>
                  <th>Available</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="font-body text-body-md text-on-surface/70">
                      {rows.length === 0 ? "No pack sizes yet. Add them under Products." : "No packs match that search."}
                    </td>
                  </tr>
                ) : (
                  filtered.map((row) => {
                    const selectedRow = row.variantId === selectedId;
                    return (
                      <tr
                        key={row.variantId}
                        className={selectedRow ? "is-selected" : undefined}
                        onClick={() => setSelectedId(row.variantId)}
                      >
                        <td>
                          <button type="button" className="row-open text-left" onClick={() => setSelectedId(row.variantId)}>
                            <span className="font-body text-body-md text-on-surface">{row.productName}</span>
                            <span className="mt-0.5 block font-label text-label-sm uppercase tracking-wider text-on-surface/60">
                              {row.productStatus}
                            </span>
                          </button>
                        </td>
                        <td>{row.label}</td>
                        <td className="font-mono text-mono-md">{row.sku}</td>
                        <td className="font-mono tabular-nums">{row.stock?.onHandQuantity ?? "—"}</td>
                        <td className="font-mono tabular-nums">{row.stock?.reservedQuantity ?? "—"}</td>
                        <td className="font-mono tabular-nums">{row.stock?.safetyStockQuantity ?? "—"}</td>
                        <td className="font-mono tabular-nums text-secondary">{row.stock?.availableQuantity ?? "—"}</td>
                        <td>
                          {row.stock ? (
                            <span className="font-label text-label-md text-primary">In stock</span>
                          ) : (
                            <span className="font-label text-label-md text-secondary">Not received</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          )}

          {selected && (
            <section className="card flex flex-col gap-gutter-md p-gutter-lg">
              <div>
                <h2 className="font-headline text-headline-sm text-on-surface">
                  {selected.productName} · {selected.label}
                </h2>
                <p className="mt-1 font-mono text-mono-sm text-on-surface/70">SKU {selected.sku}</p>
                <p className="mt-1 break-all font-mono text-mono-sm text-on-surface/70">Variant {selected.variantId}</p>
              </div>

              {selected.stock && (
                <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
                  <Metric label="On hand" value={selected.stock.onHandQuantity} />
                  <Metric label="Reserved" value={selected.stock.reservedQuantity} />
                  <Metric label="Safety" value={selected.stock.safetyStockQuantity} />
                  <Metric label="Available" value={selected.stock.availableQuantity} />
                </dl>
              )}

              <form onSubmit={onReceive} className="grid gap-gutter-md md:grid-cols-3">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-on-surface">
                    {selected.stock ? "Add units" : "On hand"}
                  </span>
                  <input
                    type="number"
                    min={1}
                    value={onHand}
                    onChange={(event) => setOnHand(Number(event.target.value))}
                    className="field font-mono"
                    required
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-on-surface">Safety stock</span>
                  <input
                    type="number"
                    min={0}
                    value={safetyStock}
                    onChange={(event) => setSafetyStock(Number(event.target.value))}
                    className="field font-mono"
                    required
                  />
                </label>
                <div className="flex items-end">
                  <button type="submit" disabled={pending} className="btn-primary">
                    {selected.stock ? "Receive more stock" : "Receive stock"}
                  </button>
                </div>
              </form>
            </section>
          )}
        </>
      )}
    </div>
  );
}

async function loadStockRows(): Promise<StockRow[]> {
  const products = await adminListProducts();
  const variantIds = products.flatMap((product) => product.variants.map((variant) => variant.variantId));
  const stock = await getAvailabilities(variantIds);
  const byVariant = new Map(stock.map((item) => [item.variantId, item]));

  return products.flatMap((product) =>
    product.variants.map((variant) => ({
      productId: product.productId,
      productName: product.name,
      productStatus: product.status,
      variantId: variant.variantId,
      sku: variant.sku,
      label: variant.label,
      stock: byVariant.get(variant.variantId) ?? null,
    })),
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <dt className="font-label text-label-sm text-on-surface/70">{label}</dt>
      <dd className="font-mono text-headline-sm tabular-nums text-secondary">{value}</dd>
    </div>
  );
}
