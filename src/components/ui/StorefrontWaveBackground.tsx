"use client";

import { usePathname } from "next/navigation";
import { HomePageWaves } from "@/components/ui/FlagWaves";

export function StorefrontWaveBackground() {
  const pathname = usePathname();

  if (pathname === "/" || pathname === "/offers" || pathname === "/login") {
    return null;
  }

  return (
    <div className="pointer-events-none absolute inset-0 bg-[#f6f7f4]" aria-hidden="true">
      <HomePageWaves />
    </div>
  );
}
