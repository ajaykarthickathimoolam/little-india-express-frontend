export function Pager({
  page,
  totalPages,
  total,
  pageSize,
  onPage,
  label,
}: {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  onPage: (page: number) => void;
  label: string;
}) {
  if (totalPages <= 1) {
    return null;
  }
  const start = total === 0 ? 0 : page * pageSize + 1;
  const end = Math.min((page + 1) * pageSize, total);
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="font-body text-body-sm text-muted">
        Showing {start}–{end} of {total}
      </p>
      <nav aria-label={label} className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 0}
          onClick={() => onPage(page - 1)}
          className="rounded-full px-3 py-1.5 font-label text-label-sm text-navy ring-1 ring-outline hover:ring-primary disabled:opacity-40"
        >
          Previous
        </button>
        <span className="px-2 font-label text-label-sm text-navy">
          Page {page + 1} of {totalPages}
        </span>
        <button
          type="button"
          disabled={page + 1 >= totalPages}
          onClick={() => onPage(page + 1)}
          className="rounded-full px-3 py-1.5 font-label text-label-sm text-navy ring-1 ring-outline hover:ring-primary disabled:opacity-40"
        >
          Next
        </button>
      </nav>
    </div>
  );
}
