// GET /api/invoice/:id  → the sale, with its status refreshed from the vendor node.
import { NextResponse } from "next/server";
import { publicRates } from "@/lib/config";
import { apiError, errorResponse } from "@/lib/http";
import { getSale, refreshSale } from "@/lib/sales";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sale = getSale(id);
  if (!sale) return apiError("not_found", "sale not found", 404);
  try {
    return NextResponse.json({ sale: await refreshSale(sale), rates: publicRates() });
  } catch (e) {
    return errorResponse(e, "vendor");
  }
}
