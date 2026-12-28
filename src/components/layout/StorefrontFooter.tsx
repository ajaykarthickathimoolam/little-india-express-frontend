import Link from "next/link";
import { PaymentOptions } from "@/components/store/PaymentOptions";
import { BrandMark } from "@/components/ui/BrandMark";

export function StorefrontFooter() {
  return (
    <footer className="mt-auto bg-navy text-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-8 md:grid-cols-4">
        <div>
          <BrandMark light compact />
          <p className="mt-4 max-w-xs font-body text-body-md text-white/75">
            Bringing India closer to you. Everyday Indian groceries, packed with care and delivered to your door.
          </p>
        </div>
        <div>
          <h2 className="font-headline text-title-md text-white">Quick Links</h2>
          <ul className="mt-4 flex flex-col gap-2 font-body text-body-md text-white/80">
            <li>
              <Link href="/" className="hover:text-primary">
                Home
              </Link>
            </li>
            <li>
              <Link href="/categories" className="hover:text-primary">
                Categories
              </Link>
            </li>
            <li>
              <Link href="/offers" className="hover:text-primary">
                Offers
              </Link>
            </li>
            <li>
              <Link href="/about" className="hover:text-primary">
                About Us
              </Link>
            </li>
            <li>
              <Link href="/contact" className="hover:text-primary">
                Contact
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <h2 className="font-headline text-title-md text-white">Customer Care</h2>
          <ul className="mt-4 flex flex-col gap-2 font-body text-body-md text-white/80">
            <li>
              <Link href="/track" className="hover:text-primary">
                Track Order
              </Link>
            </li>
            <li>
              <Link href="/faqs" className="hover:text-primary">
                FAQs
              </Link>
            </li>
            <li>
              <Link href="/orders" className="hover:text-primary">
                My Orders
              </Link>
            </li>
            <li>
              <Link href="/account" className="hover:text-primary">
                My Account
              </Link>
            </li>
            <li>
              <Link href="/admin/login" className="hover:text-primary">
                Owner sign in
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <h2 className="font-headline text-title-md text-white">Stay in touch</h2>
          <p className="mt-4 font-body text-body-md text-white/75">
            Newsletter signup is not available yet. Browse the pantry or contact the store for help with an order.
          </p>
          <Link href="/contact" className="btn-primary mt-4 inline-flex">
            Contact us
          </Link>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto max-w-6xl px-4 py-5 sm:px-8">
          <PaymentOptions variant="footer" />
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-4 font-body text-body-sm text-white/70 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>© {new Date().getFullYear()} Little India Express. All Rights Reserved.</p>
          <div className="flex gap-4">
            <Link href="/faqs" className="hover:text-white">
              FAQs
            </Link>
            <Link href="/about" className="hover:text-white">
              About
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
