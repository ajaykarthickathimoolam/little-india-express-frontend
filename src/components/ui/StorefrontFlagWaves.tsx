"use client";

import { usePathname } from "next/navigation";
import { GreenWave, SaffronWave } from "@/components/ui/FlagWaves";

export function StorefrontFlagWaves() {
  const pathname = usePathname();
  const bannerPage = pathname === "/" || pathname === "/offers";
  const loginPage = pathname === "/login";

  if (loginPage || pathname === "/") {
    return null;
  }

  return (
    <>
      {!bannerPage && (
        <SaffronWave className="pointer-events-none absolute inset-x-0 top-0 z-0 h-11 w-full sm:h-14 lg:h-16" />
      )}
      <GreenWave className="pointer-events-none absolute bottom-0 right-0 z-0 h-16 w-[min(100%,22rem)] sm:h-20 sm:w-[30rem] lg:h-24 lg:w-[36rem]" />
    </>
  );
}
