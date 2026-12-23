import Link from "next/link";
import { HomeSections } from "@/components/store/HomeSections";

export default function HomePage() {
  return (
    <>
      <section className="relative min-h-[62vh] overflow-hidden bg-[#0b1a33] sm:min-h-[70vh]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/hero-taj.jpg"
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-[center_38%] md:inset-y-0 md:left-[28%] md:right-0 md:h-full md:w-[72%] md:[mask-image:linear-gradient(90deg,transparent_0%,black_26%)] md:[-webkit-mask-image:linear-gradient(90deg,transparent_0%,black_26%)]"
        />
        <div
          className="absolute inset-0 bg-[linear-gradient(90deg,rgba(11,26,51,0.94)_0%,rgba(11,26,51,0.78)_42%,rgba(11,26,51,0.28)_100%)] md:bg-[linear-gradient(90deg,#0b1a33_0%,#0b1a33_30%,rgba(11,26,51,0.55)_40%,rgba(11,26,51,0.12)_52%,transparent_64%)]"
          aria-hidden="true"
        />
        <div className="relative z-[2] mx-auto flex min-h-[62vh] max-w-6xl flex-col justify-center px-4 py-16 sm:min-h-[70vh] sm:px-8">
          <p className="font-label text-label-sm uppercase tracking-[0.18em] text-[#ffe1b0] [text-shadow:0_2px_14px_rgba(11,26,51,0.7)]">Little India Express</p>
          <h1 className="mt-3 max-w-xl font-display text-display-lg-mobile text-white [text-shadow:0_2px_18px_rgba(11,26,51,0.72)] sm:mt-4 lg:text-display-lg">
            Your Indian
            <span className="block">Grocery Store</span>
            <span className="block">Online</span>
          </h1>
          <p className="mt-4 max-w-md font-body text-body-lg text-white [text-shadow:0_2px_14px_rgba(11,26,51,0.7)]">Fresh • Affordable • Convenient</p>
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
