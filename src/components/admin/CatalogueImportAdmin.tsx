"use client";

import { FormEvent, useState } from "react";
import { ApiError, importCatalogueCsv, type ImportResult } from "@/lib/api";

export function CatalogueImportAdmin() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fileInput = form.elements.namedItem("file") as HTMLInputElement | null;
    const file = fileInput?.files?.[0];
    if (!file) {
      setError("Choose a CSV file first.");
      return;
    }
    setPending(true);
    setError(null);
    setResult(null);
    void importCatalogueCsv(file)
      .then((next) => {
        setResult(next);
        form.reset();
      })
      .catch((caught: unknown) => {
        setError(caught instanceof ApiError ? caught.message : "Import could not be completed.");
      })
      .finally(() => setPending(false));
  }

  return (
    <div className="flex flex-col gap-8">
      <header>
        <p className="eyebrow">Catalog</p>
        <h1 className="mt-2 font-headline text-headline-lg text-primary">Import products</h1>
        <p className="mt-2 max-w-2xl font-body text-body-lg text-on-surface">
          Upload one CSV row per pack/SKU. Matching category and product names are reused; existing SKUs update price and
          stay in stock.
        </p>
      </header>

      <section className="flex flex-col gap-4 border-b border-outline/70 pb-8">
        <h2 className="font-headline text-title-lg text-primary">1. Get the template</h2>
        <p className="max-w-xl font-body text-body-md text-on-surface">
          Columns: category, product_name, description, image_url, sku, pack_label, price_usd, stock_on_hand,
          safety_stock, publish.
        </p>
        <a href="/templates/product-import-template.csv" download className="btn-secondary w-fit">
          Download CSV template
        </a>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="font-headline text-title-lg text-primary">2. Upload your file</h2>
        <form onSubmit={onSubmit} className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <label className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="font-label text-label-md text-on-surface">CSV file</span>
            <input name="file" type="file" accept=".csv,text/csv" required className="field" />
          </label>
          <button type="submit" disabled={pending} className="btn-primary shrink-0">
            {pending ? "Importing…" : "Import catalogue"}
          </button>
        </form>
        {error && (
          <p className="font-body text-body-md text-on-surface" role="alert">
            {error}
          </p>
        )}
      </section>

      {result && (
        <section className="flex flex-col gap-4 border-t border-outline/70 pt-8">
          <h2 className="font-headline text-title-lg text-primary">Import result</h2>
          <p className="font-body text-body-md text-on-surface">
            {result.totalRows} rows · {result.created} created · {result.updated} updated · {result.failed} failed
          </p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] border-collapse text-left">
              <thead>
                <tr className="border-b border-outline/70">
                  <th className="py-2 pr-3 font-label text-label-sm text-muted">Row</th>
                  <th className="py-2 pr-3 font-label text-label-sm text-muted">SKU</th>
                  <th className="py-2 pr-3 font-label text-label-sm text-muted">Product</th>
                  <th className="py-2 pr-3 font-label text-label-sm text-muted">Status</th>
                  <th className="py-2 font-label text-label-sm text-muted">Message</th>
                </tr>
              </thead>
              <tbody>
                {result.rows.map((row) => (
                  <tr key={`${row.rowNumber}-${row.sku ?? "x"}`} className="border-b border-outline/40">
                    <td className="py-2 pr-3 font-body text-body-sm">{row.rowNumber}</td>
                    <td className="py-2 pr-3 font-body text-body-sm">{row.sku ?? "—"}</td>
                    <td className="py-2 pr-3 font-body text-body-sm">{row.productName ?? "—"}</td>
                    <td className="py-2 pr-3 font-label text-label-sm">{row.status}</td>
                    <td className="py-2 font-body text-body-sm text-on-surface/80">{row.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
