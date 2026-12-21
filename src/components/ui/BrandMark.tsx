import Image from "next/image";
import Link from "next/link";

export function BrandMark({
  href = "/",
  light = false,
  compact = false,
}: {
  href?: string;
  light?: boolean;
  compact?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden ${
        light ? "rounded-md bg-white p-1.5 shadow-soft" : ""
      }`}
      aria-label="Little India Express"
    >
      <Image
        src="/brand/logo.jpg"
        alt="Little India Express"
        width={compact ? 140 : 180}
        height={compact ? 48 : 64}
        className={`block w-auto object-contain object-left ${
          compact ? "h-10 max-w-[9.5rem] sm:h-11 sm:max-w-[11rem]" : "h-12 max-w-[11rem] sm:h-14 sm:max-w-[13rem]"
        }`}
        priority
      />
    </Link>
  );
}
