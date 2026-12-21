import Link from "next/link";
import { HomeSections } from "@/components/store/HomeSections";

export default function HomePage() {
  return (
    <>
      <section className="relative min-h-[62vh] overflow-hidden bg-[#7a2e12] sm:min-h-[70vh]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/hero-taj.jpg"
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-[72%_center]"
        />
        <div className="hero-photo-wash absolute inset-0" />
        <div className="relative z-[2] mx-auto flex min-h-[62vh] max-w-6xl flex-col justify-center px-4 py-16 sm:min-h-[70vh] sm:px-8">
          <p className="font-label text-label-sm uppercase tracking-[0.18em] text-[#ffe1b0]">Little India Express</p>
          <h1 className="mt-3 max-w-xl font-display text-display-lg-mobile text-white sm:mt-4 lg:text-display-lg">
            Your Indian
            <span className="block">Grocery Store</span>
            <span className="block">Online</span>
          </h1>
          <p className="mt-4 max-w-md font-body text-body-lg text-white/95">Fresh • Affordable • Convenient</p>
          <div className="mt-7">
            <Link href="/groceries" className="btn-primary">
              Shop Now
              <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </section>
      <div className="india-page-wash">
        <HomeSections />
      </div>
    </>
  );
}
