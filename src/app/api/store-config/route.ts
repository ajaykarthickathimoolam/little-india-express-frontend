import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json(
    { cardPaymentsEnabled: process.env.CARD_PAYMENTS_ENABLED?.trim().toLowerCase() === "true" },
    { headers: { "Cache-Control": "no-store" } },
  );
}
