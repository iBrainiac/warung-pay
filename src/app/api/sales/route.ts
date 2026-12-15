// GET /api/sales  → today's sales and totals for the vendor screen.
import { NextResponse } from "next/server";
import { config, publicRates } from "@/lib/config";
import { errorResponse } from "@/lib/http";
import { listTodaysSales, refreshSale } from "@/lib/sales";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    // Ask the node about any sale still waiting, and use the refreshed rows for the list and totals.
    const sales = await Promise.all(
      listTodaysSales().map((s) => (s.status === "pending" ? refreshSale(s).catch(() => s) : s)),
    );
    const paid = sales.filter((s) => s.status === "paid");
    return NextResponse.json({
      shopName: config.shopName,
      mode: config.mode,
      rates: publicRates(),
      sales,
      totals: {
        count: paid.length,
        idr: paid.reduce((sum, s) => sum + s.idr, 0),
        shannons: paid.reduce((sum, s) => sum + BigInt(s.shannons), 0n).toString(),
      },
    });
  } catch (e) {
    return errorResponse(e);
  }
}
