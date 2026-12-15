// POST /api/pay  { id }  → the demo customer wallet (payer node) pays the sale's invoice.
// This is the simulated customer side: in production the customer's own Fiber wallet pays.
import { NextResponse } from "next/server";
import { FiberError, getFiber } from "@/lib/fiber";
import { apiError, errorResponse, paymentFailureCode } from "@/lib/http";
import { getSale, refreshSale } from "@/lib/sales";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { id?: unknown } | null;
  const found = typeof body?.id === "string" ? getSale(body.id) : undefined;
  if (!found) return apiError("not_found", "sale not found", 404);

  // 1. Is the bill still payable? (asks the vendor node)
  let sale;
  try {
    sale = await refreshSale(found);
  } catch (e) {
    return errorResponse(e, "vendor");
  }
  if (sale.status === "paid") return apiError("already_paid", "this bill is already paid", 409, { sale });
  if (sale.status !== "pending") return apiError("expired", `this bill is ${sale.status}`, 409, { sale });

  // 2. Pay it (demo customer wallet node).
  try {
    const payment = await getFiber().payer.pay(sale.invoiceAddress);
    if (payment.status === "Failed") {
      const reason = payment.error ?? "payment failed";
      return apiError(paymentFailureCode(reason), reason, 502, { payment });
    }
    // Created / Inflight / Success: the page keeps polling /api/invoice/:id until the vendor sees "Paid".
    return NextResponse.json({ payment });
  } catch (e) {
    // A node that answers with an error about the route or balance is not "offline".
    if (e instanceof FiberError && !e.unreachable) {
      return apiError(paymentFailureCode(e.message), e.message, 502);
    }
    return errorResponse(e, "payer");
  }
}
