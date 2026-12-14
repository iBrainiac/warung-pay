// Amount helpers. Safe to use on both server and client.
// Fiber amounts are shannons (1 CKB = 100,000,000 shannons), sent as hex strings.

export const SHANNONS_PER_CKB = 100_000_000n;

export function idrToShannons(idr: number, idrPerCkb: number): bigint {
  return (BigInt(Math.round(idr)) * SHANNONS_PER_CKB) / BigInt(Math.round(idrPerCkb));
}

export function toHex(n: bigint): string {
  return "0x" + n.toString(16);
}

export function formatIdr(idr: number): string {
  return "Rp " + Math.round(idr).toLocaleString("id-ID");
}

export function formatCkb(shannons: string | bigint): string {
  const ckb = Number(BigInt(shannons)) / Number(SHANNONS_PER_CKB);
  return ckb.toLocaleString("en-US", { maximumFractionDigits: 2 }) + " CKB";
}

export function formatUsd(idr: number, idrPerUsd: number): string {
  return "$" + (idr / idrPerUsd).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
