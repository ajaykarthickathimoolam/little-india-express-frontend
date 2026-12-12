import Link from "next/link";
import { BrandMark } from "@/components/ui/BrandMark";

export function StorefrontFooter() {
  return (
    <footer>
      <section id="story" className="brand-panel text-on-primary">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:gap-10 sm:px-8 sm:py-16 md:grid-cols-3">
          {[
            {
              n: "01",
              title: "Picked with care",
              body: "We stock trusted brands and everyday staples you actually cook with — from fragrant rice to whole spices.",
            },
            {
              n: "02",
              title: "Ready when you are",
              body: "Order ahead for easy pickup or neighbourhood delivery, so dinner still tastes like home.",
            },
            {
              n: "03",
              title: "Neighbors first",
              body: "A warm, independent grocer rooted in our local community — not a faceless warehouse.",
            },
          ].map((item) => (
            <div key={item.n}>
              <p className="font-label text-label-sm text-gold">{item.n}</p>
              <h2 className="mt-3 font-headline text-headline-sm text-on-primary">{item.title}</h2>
              <p className="mt-3 max-w-sm font-body text-body-md text-on-primary/80">{item.body}</p>
            </div>
          ))}
        </div>
      </section>
      <div className="border-t border-outline bg-surface-card">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-8">
          <BrandMark compact />
          <p className="font-body text-body-sm text-muted">Fresh finds, warm service, and a little more masala.</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Link href="/orders" className="font-label text-label-md text-muted hover:text-primary">
              Orders
            </Link>
            <Link href="/track" className="font-label text-label-md text-muted hover:text-primary">
              Track
            </Link>
            <Link href="/admin/login" className="font-label text-label-md text-primary">
              Owner sign in
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
