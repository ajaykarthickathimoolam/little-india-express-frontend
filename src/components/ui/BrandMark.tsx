import Link from "next/link";

export function BrandMark({
  href = "/",
  light = false,
  compact = false,
}: {
  href?: string;
  light?: boolean;
  /** Hide the wordmark on narrow screens when true. */
  compact?: boolean;
}) {
  return (
    <Link href={href} className="flex min-w-0 shrink items-center gap-2.5">
      <span
        className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-display text-lg font-semibold ${
          light ? "bg-on-primary/15 text-on-primary" : "bg-primary text-on-primary"
        }`}
      >
        L
      </span>
      <span
        className={`font-display text-title-lg leading-none ${light ? "text-on-primary" : "text-on-surface"} ${
          compact ? "hidden min-[420px]:inline" : ""
        }`}
      >
        Little India <span className="font-semibold">Express</span>
      </span>
    </Link>
  );
}
