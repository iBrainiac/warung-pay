// Server-side settings, read from .env.local (see .env.example).

function num(name: string, fallback: number): number {
  const raw = process.env[name];
  const value = raw === undefined || raw === "" ? fallback : Number(raw);
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${name} must be a positive number, got "${raw}"`);
  }
  return value;
}

export type FiberMode = "mock" | "rpc";

const mode = (process.env.FIBER_MODE ?? "mock") as FiberMode;
if (mode !== "mock" && mode !== "rpc") {
  throw new Error(`FIBER_MODE must be "mock" or "rpc", got "${mode}"`);
}

export const config = {
  mode,
  vendorRpcUrl: process.env.FIBER_VENDOR_RPC_URL || "http://127.0.0.1:8237",
  payerRpcUrl: process.env.FIBER_PAYER_RPC_URL || "http://127.0.0.1:8227",
  rpcToken: process.env.FIBER_RPC_TOKEN || undefined,
  currency: process.env.FIBER_CURRENCY || "Fibt",
  invoiceExpirySeconds: num("INVOICE_EXPIRY_SECONDS", 600),
  shopName: process.env.SHOP_NAME || "Warung Bu Sri",
  idrPerCkb: num("DEMO_IDR_PER_CKB", 1000),
  idrPerUsd: num("DEMO_IDR_PER_USD", 16000),
};

export function publicRates() {
  return { idrPerCkb: config.idrPerCkb, idrPerUsd: config.idrPerUsd };
}
