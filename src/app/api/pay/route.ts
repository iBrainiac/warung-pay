// POST /api/pay  { id }  → the demo customer wallet (payer node) pays the sale's invoice.
// This is the simulated customer side: in production the customer's own Fiber wallet pays.
import { NextResponse } from "next/server";
import { getFiber } from "@/lib/fiber";
import { errorResponse } from "@/lib/http";
import { getSale, refreshSale } from "@/lib/sales";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { id?: unknown } | null;
  const sale = typeof body?.id === "string" ? getSale(body.id) : undefined;
  if (!sale) return NextResponse.json({ error: "sale not found" }, { status: 404 });

  try {
    await refreshSale(sale);
    if (sale.status !== "pending") {
      return NextResponse.json({ error: `this bill is already ${sale.status}`, sale }, { status: 409 });
    }
    const payment = await getFiber().payer.pay(sale.invoiceAddress);
    if (payment.status === "Failed") {
      return NextResponse.json({ error: payment.error ?? "payment failed", payment }, { status: 502 });
    }
    // Created / Inflight / Success: the page keeps polling /api/invoice/:id until the vendor sees "Paid".
    return NextResponse.json({ payment });
  } catch (e) {
    return errorResponse(e);
  }
}
