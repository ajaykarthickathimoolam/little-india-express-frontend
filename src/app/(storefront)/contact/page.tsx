import { ContactForm } from "@/components/store/ContactForm";

export default function ContactPage() {
  return (
    <div className="page-shell">
      <header>
        <p className="eyebrow text-white [text-shadow:0_1px_2px_rgba(120,52,8,0.35)]">Customer care</p>
        <h1 className="mt-2 font-headline text-headline-lg text-navy">Contact Us</h1>
        <p className="mt-2 max-w-prose font-body text-body-lg text-muted">
          Need help with an order, delivery, or a product on the shelf? Reach the store or send a note below.
        </p>
      </header>
      <div className="grid gap-8 lg:grid-cols-2">
        <section className="card p-6">
          <h2 className="font-headline text-headline-sm text-navy">Store details</h2>
          <ul className="mt-4 flex flex-col gap-4 font-body text-body-md">
            <li>
              <p className="font-label text-label-md text-muted">Orders and tracking</p>
              <p>Sign in to your account to see order status and delivery progress.</p>
            </li>
            <li>
              <p className="font-label text-label-md text-muted">Owner workspace</p>
              <p>Store staff can sign in from the footer owner link.</p>
            </li>
            <li>
              <p className="font-label text-label-md text-muted">Help topics</p>
              <p>Delivery, payment, and account answers are on the FAQs page.</p>
            </li>
          </ul>
        </section>
        <ContactForm />
      </div>
    </div>
  );
}
