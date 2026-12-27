import { GroceryCatalogue } from "@/components/store/GroceryCatalogue";
import { HomePageWaves } from "@/components/ui/FlagWaves";

export default async function OffersPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; q?: string }>;
}) {
  const { category, q } = await searchParams;
  return (
    <>
      <section className="relative overflow-hidden bg-navy">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/offers-banner.jpg" alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="brand-photo-wash absolute inset-0" />
        <div className="relative mx-auto max-w-6xl px-4 py-8 sm:px-8 sm:py-16">
          <p className="font-label text-label-sm uppercase tracking-[0.18em] text-saffron">From the pantry</p>
          <h1 className="mt-2 max-w-xl font-headline text-headline-md text-white sm:mt-3 sm:text-display-lg-mobile">
            Special Offers
          </h1>
          <p className="mt-2 max-w-lg font-body text-body-md text-white/90 sm:mt-3 sm:text-body-lg">
            Shop items with a current offer price. If nothing is on sale, the full pantry is listed at the regular catalogue price.
          </p>
        </div>
      </section>
      <div className="relative bg-[#f6f7f4]">
        <HomePageWaves />
        <div className="page-shell relative z-10">
          <GroceryCatalogue embedded saleOnly initialCategory={category || null} initialQuery={q || ""} />
        </div>
      </div>
    </>
  );
}
