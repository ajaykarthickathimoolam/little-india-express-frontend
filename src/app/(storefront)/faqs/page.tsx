const faqs = [
  {
    q: "How do I place an order?",
    a: "Browse groceries, add items to your cart, sign in, choose a saved delivery address, then place the order with cash on delivery or the online payment option.",
  },
  {
    q: "How can I track my order?",
    a: "Open Track from your account or the footer. You will see confirmation, packing, dispatch, and delivery steps for each order.",
  },
  {
    q: "What payment methods do you accept?",
    a: "You can pay cash on delivery when it is available for your order, or use the online payment option. Card, UPI, and PayPal checkout are not connected yet.",
  },
  {
    q: "Is delivery free?",
    a: "Neighbourhood delivery is included on every order. Checkout does not add a separate delivery charge.",
  },
  {
    q: "Can I cancel an order?",
    a: "You can cancel an order while it is still in Placed status. After the store confirms it, cancellation is handled by the shop.",
  },
  {
    q: "Do you offer discounts or coupons?",
    a: "Some items have an offer price. The product card shows the current selling price, and a crossed-out compare-at price when a sale is live. Coupon codes are not available yet.",
  },
];

export default function FaqsPage() {
  return (
    <div className="page-shell">
      <header>
        <p className="eyebrow text-navy">Help</p>
        <h1 className="mt-2 font-headline text-headline-lg text-navy">Frequently Asked Questions</h1>
      </header>
      <div className="flex flex-col gap-3">
        {faqs.map((item) => (
          <details key={item.q} className="card p-5">
            <summary className="cursor-pointer font-headline text-title-md text-navy">{item.q}</summary>
            <p className="mt-3 font-body text-body-md text-muted">{item.a}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
