import Link from "next/link";

export function BrandMark({ href = "/", light = false }: { href?: string; light?: boolean }) {
  return (
    <Link href={href} className="flex shrink-0 items-center gap-2.5">
      <span
        className={`inline-flex h-9 w-9 items-center justify-center rounded-xl font-display text-lg font-semibold ${
          light ? "bg-on-primary/15 text-on-primary" : "bg-primary text-on-primary"
        }`}
      >
        L
      </span>
      <span className={`font-display text-title-lg leading-none ${light ? "text-on-primary" : "text-on-surface"}`}>
        Little India <span className="font-semibold">Express</span>
      </span>
    </Link>
  );
}
