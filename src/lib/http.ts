import { NextResponse } from "next/server";
import { FiberError } from "./fiber";

export function errorResponse(e: unknown): NextResponse {
  const message = e instanceof Error ? e.message : String(e);
  // FiberError = the node refused or could not be reached; anything else is our bug.
  const status = e instanceof FiberError ? 502 : 500;
  console.error("[warung-pay]", message);
  return NextResponse.json({ error: message }, { status });
}
