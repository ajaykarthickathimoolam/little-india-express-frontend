import Link from "next/link";
import { GroceryCatalogue } from "@/components/store/GroceryCatalogue";

export default function HomePage() {
  return (
    <>
      <section className="relative min-h-[78vh] overflow-hidden bg-primary">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/hero-spices.jpg"
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-primary/80 via-primary/45 to-transparent" />
        <div className="relative mx-auto flex min-h-[78vh] max-w-6xl flex-col justify-end px-5 pb-16 pt-24 sm:px-8 lg:pb-20">
          <p className="eyebrow text-gold">Your neighborhood Indian grocer</p>
          <h1 className="mt-4 max-w-xl font-display text-display-lg-mobile text-on-primary lg:text-display-lg">
            Everyday staples.
            <span className="block text-gold">Extraordinary flavor.</span>
          </h1>
          <p className="mt-5 max-w-md font-body text-body-lg text-on-primary/90">
            From fragrant basmati to the perfect chai, discover thoughtfully sourced favorites that taste like home.
          </p>
          <div className="mt-8 flex flex-wrap items-end justify-between gap-6">
            <Link href="#shop" className="btn-gold">
              Shop the pantry
              <span aria-hidden="true">→</span>
            </Link>
            <div className="rounded-2xl bg-primary/70 px-4 py-3 text-on-primary backdrop-blur-sm">
              <p className="font-label text-label-sm uppercase tracking-[0.14em] text-on-primary/70">Fresh this week</p>
              <p className="font-headline text-title-lg">Small-batch paneer</p>
            </div>
          </div>
        </div>
      </section>

      <section id="shop" className="page-shell">
        <GroceryCatalogue variant="home" />
      </section>
    </>
  );
}
