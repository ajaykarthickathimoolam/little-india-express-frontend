import Link from "next/link";

export default function AboutPage() {
  return (
    <div className="page-shell">
      <div className="grid items-center gap-10 lg:grid-cols-2">
        <div>
          <p className="eyebrow">About Little India Express</p>
          <h1 className="mt-2 font-headline text-headline-lg text-navy">Bringing India closer to you</h1>
          <p className="mt-4 font-body text-body-lg text-muted">
            Little India Express is a neighbourhood Indian grocer. We stock everyday staples — rice, dals, spices, tea,
            snacks, and fresh favourites — and deliver them with care.
          </p>
          <ul className="mt-6 flex flex-col gap-3 font-body text-body-md text-navy">
            <li className="flex items-center gap-2">
              <span className="material-symbols-outlined text-secondary" aria-hidden="true">
                check_circle
              </span>
              Fresh and quality products
            </li>
            <li className="flex items-center gap-2">
              <span className="material-symbols-outlined text-secondary" aria-hidden="true">
                check_circle
              </span>
              Great prices on everyday staples
            </li>
            <li className="flex items-center gap-2">
              <span className="material-symbols-outlined text-secondary" aria-hidden="true">
                check_circle
              </span>
              Fast and reliable delivery
            </li>
          </ul>
          <Link href="/groceries" className="btn-primary mt-8 inline-flex">
            Shop Now
          </Link>
        </div>
        <div className="card overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/about-shopper.jpg" alt="Shopper with Indian groceries" className="h-full w-full object-cover" />
        </div>
      </div>
    </div>
  );
}
