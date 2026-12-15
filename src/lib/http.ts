import { NextResponse } from "next/server";
import { FiberError } from "./fiber";

/**
 * What went wrong, as a short code the pages translate into a friendly message (see i18n.ts "err_*").
 * The technical message is still returned as `error` and logged, for debugging.
 */
export type ErrorCode =
  | "invalid_amount"
  | "not_found"
  | "already_paid"
  | "expired"
  | "vendor_offline" // the warung's node can't be reached
  | "wallet_offline" // the demo customer wallet's node can't be reached
  | "no_route" // payment found no usable channel path: not enough balance, or channel not ready yet
  | "payment_failed"
  | "internal";

export function apiError(code: ErrorCode, error: string, status: number, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ code, error, ...extra }, { status });
}

/** Turn a failed payment's reason (from send_payment / get_payment) into a code. */
export function paymentFailureCode(reason: string | undefined): ErrorCode {
  const r = (reason ?? "").toLowerCase();
  if (r.includes("route") || r.includes("balance") || r.includes("capacity") || r.includes("insufficient")) {
    return "no_route";
  }
  if (r.includes("expired")) return "expired";
  return "payment_failed";
}

/**
 * Turn an exception into a response. `side` says which node the failing call went to,
 * so "can't reach the node" can name the right one.
 */
export function errorResponse(e: unknown, side: "vendor" | "payer" = "vendor"): NextResponse {
  const message = e instanceof Error ? e.message : String(e);
  console.error("[warung-pay]", message);

  if (e instanceof FiberError) {
    if (e.unreachable) return apiError(side === "vendor" ? "vendor_offline" : "wallet_offline", message, 503);
    return apiError(paymentFailureCode(message), message, 502);
  }
  return apiError("internal", message, 500);
}
