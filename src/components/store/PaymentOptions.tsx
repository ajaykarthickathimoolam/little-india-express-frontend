"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

const CardPaymentsContext = createContext(false);

/** Reads CARD_PAYMENTS_ENABLED at runtime so storefront pages can stay static. */
export function PaymentOptionsProvider({ children }: { children: ReactNode }) {
  const [cardPaymentsEnabled, setCardPaymentsEnabled] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/store-config")
      .then((response) => (response.ok ? response.json() : null))
      .then((config: { cardPaymentsEnabled?: boolean } | null) => {
        if (!cancelled) {
          setCardPaymentsEnabled(config?.cardPaymentsEnabled === true);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return <CardPaymentsContext.Provider value={cardPaymentsEnabled}>{children}</CardPaymentsContext.Provider>;
}

export function PaymentOptions({ variant = "panel" }: { variant?: "panel" | "footer" }) {
  const cardPaymentsEnabled = useContext(CardPaymentsContext);
  const footer = variant === "footer";

  const options: { label: string; icon: ReactNode }[] = [
    {
      label: "Cash on Delivery",
      icon: (
        <span className="material-symbols-outlined text-[1.35rem] text-india-green" aria-hidden="true">
          payments
        </span>
      ),
    },
  ];
  if (cardPaymentsEnabled) {
    options.push({ label: "Visa accepted", icon: <VisaMark /> }, { label: "Mastercard accepted", icon: <MastercardMark /> });
  }

  return (
    <section
      aria-label="Payment Options"
      className={footer ? "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between" : "mt-5 border-t border-outline pt-4"}
    >
      <h2 className={footer ? "font-headline text-title-md text-white" : "font-headline text-title-md text-navy"}>Payment Options</h2>
      <ul className={`flex flex-wrap gap-2 ${footer ? "" : "mt-3"}`}>
        {options.map((option) => (
          <li
            key={option.label}
            className="inline-flex items-center gap-2 rounded-md border border-outline border-b-2 border-b-saffron bg-white px-3 py-1.5 font-label text-label-md text-navy"
          >
            {option.icon}
            {option.label}
          </li>
        ))}
      </ul>
    </section>
  );
}

function VisaMark() {
  return (
    <span className="rounded bg-[#1a1f71] px-1.5 py-0.5 text-[10px] font-bold italic leading-none tracking-wide text-white" aria-hidden="true">
      VISA
    </span>
  );
}

function MastercardMark() {
  return (
    <svg width="26" height="16" viewBox="0 0 26 16" aria-hidden="true">
      <circle cx="8.5" cy="8" r="7" fill="#eb001b" />
      <circle cx="17.5" cy="8" r="7" fill="#f79e1b" fillOpacity="0.9" />
    </svg>
  );
}
