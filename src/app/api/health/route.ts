// GET /api/health  → is each Fiber node reachable? For local checks while setting up.
import { NextResponse } from "next/server";
import { config } from "@/lib/config";
import { getFiber } from "@/lib/fiber";

export const dynamic = "force-dynamic";

async function check(fn: () => Promise<unknown>) {
  try {
    const info = (await fn()) as Record<string, unknown>;
    return { ok: true, pubkey: info?.pubkey ?? info?.node_id ?? null, mock: info?.mock ?? false };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function GET() {
  const fiber = getFiber();
  const [vendor, payer] = await Promise.all([check(fiber.vendor.info), check(fiber.payer.info)]);
  return NextResponse.json({ mode: config.mode, vendor, payer }, { status: vendor.ok && payer.ok ? 200 : 503 });
}
