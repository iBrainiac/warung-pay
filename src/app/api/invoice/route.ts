// POST /api/invoice  { idr: number }  → vendor node creates a Fiber invoice for that amount.
import { NextResponse } from "next/server";
import { publicRates } from "@/lib/config";
import { apiError, errorResponse } from "@/lib/http";
import { createSale, MAX_IDR, MIN_IDR } from "@/lib/sales";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { idr?: unknown } | null;
  const idr = Number(body?.idr);
  if (!Number.isInteger(idr) || idr < MIN_IDR || idr > MAX_IDR) {
    return apiError("invalid_amount", `idr must be a whole number from ${MIN_IDR} to ${MAX_IDR}`, 400);
  }
  try {
    const sale = await createSale(idr);
    return NextResponse.json({ sale, rates: publicRates() }, { status: 201 });
  } catch (e) {
    return errorResponse(e, "vendor");
  }
}
