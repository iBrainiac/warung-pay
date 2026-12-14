// Sales store. In memory for now (resets when the server restarts).
// Supabase replaces this on Wednesday; keep the functions, swap the storage.

import { randomUUID } from "node:crypto";
import { config } from "./config";
import { getFiber, type InvoiceStatus } from "./fiber";
import { formatIdr, idrToShannons } from "./money";

export type SaleStatus = "pending" | "paid" | "expired" | "cancelled";

export interface Sale {
  id: string;
  shopName: string;
  idr: number;
  shannons: string; // bigint as decimal string (JSON-safe)
  description: string;
  invoiceAddress: string;
  paymentHash: string;
  status: SaleStatus;
  mode: "mock" | "rpc";
  createdAt: string;
  expiresAt: string;
  paidAt?: string;
}

const g = globalThis as unknown as { __warungSales?: Map<string, Sale> };
const store = (g.__warungSales ??= new Map());

export const MIN_IDR = 1_000;
export const MAX_IDR = 5_000_000;

export async function createSale(idr: number): Promise<Sale> {
  const fiber = getFiber();
  const shannons = idrToShannons(idr, config.idrPerCkb);
  const description = `${config.shopName} · ${formatIdr(idr)}`;
  const invoice = await fiber.vendor.createInvoice({
    amountShannons: shannons,
    description,
    expirySeconds: config.invoiceExpirySeconds,
  });

  const now = Date.now();
  const sale: Sale = {
    id: randomUUID(),
    shopName: config.shopName,
    idr,
    shannons: shannons.toString(),
    description,
    invoiceAddress: invoice.invoiceAddress,
    paymentHash: invoice.paymentHash,
    status: "pending",
    mode: fiber.mode,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + config.invoiceExpirySeconds * 1000).toISOString(),
  };
  store.set(sale.id, sale);
  return sale;
}

export function getSale(id: string): Sale | undefined {
  return store.get(id);
}

function fromInvoiceStatus(s: InvoiceStatus): SaleStatus {
  switch (s) {
    case "Paid":
      return "paid";
    case "Expired":
      return "expired";
    case "Cancelled":
      return "cancelled";
    default:
      return "pending"; // Open, Received
  }
}

/** Ask the vendor node for the latest invoice status. Only pending sales are checked. */
export async function refreshSale(sale: Sale): Promise<Sale> {
  if (sale.status !== "pending") return sale;
  const status = fromInvoiceStatus(await getFiber().vendor.invoiceStatus(sale.paymentHash));
  if (status !== sale.status) {
    sale.status = status;
    if (status === "paid") sale.paidAt = new Date().toISOString();
  }
  return sale;
}

export function listTodaysSales(): Sale[] {
  const today = new Date().toDateString();
  return [...store.values()]
    .filter((s) => new Date(s.createdAt).toDateString() === today)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
