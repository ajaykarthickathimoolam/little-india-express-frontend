const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function formatCents(amountMinor: number) {
  return usd.format(amountMinor / 100);
}

export function parseDollarsToCents(input: string): number | null {
  const match = input.trim().replace(/^\$/, "").match(/^(\d{1,6})(?:\.(\d{1,2}))?$/);
  if (!match) {
    return null;
  }
  const dollars = Number(match[1]);
  const cents = Number((match[2] ?? "").padEnd(2, "0"));
  return dollars * 100 + cents;
}
