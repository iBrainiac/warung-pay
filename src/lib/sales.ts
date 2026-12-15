// Sales: created when the vendor makes a QR, updated when the vendor node reports a status change.
// Stored in SQLite (see db.ts), so they survive restarts.

import { randomUUID } from "node:crypto";
import { config } from "./config";
import { db } from "./db";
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

export const MIN_IDR = 1_000;
export const MAX_IDR = 5_000_000;

interface SaleRow {
  id: string;
  shop_name: string;
  idr: number;
  shannons: string;
  description: string;
  invoice_address: string;
  payment_hash: string;
  status: SaleStatus;
  mode: "mock" | "rpc";
  created_at: string;
  expires_at: string;
  paid_at: string | null;
}

function fromRow(r: SaleRow): Sale {
  return {
    id: r.id,
    shopName: r.shop_name,
    idr: r.idr,
    shannons: r.shannons,
    description: r.description,
    invoiceAddress: r.invoice_address,
    paymentHash: r.payment_hash,
    status: r.status,
    mode: r.mode,
    createdAt: r.created_at,
    expiresAt: r.expires_at,
    paidAt: r.paid_at ?? undefined,
  };
}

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

  db()
    .prepare(
      `INSERT INTO sales (id, shop_name, idr, shannons, description, invoice_address, payment_hash,
                          status, mode, created_at, expires_at)
       VALUES (@id, @shopName, @idr, @shannons, @description, @invoiceAddress, @paymentHash,
               @status, @mode, @createdAt, @expiresAt)`,
    )
    .run(sale);
  return sale;
}

export function getSale(id: string): Sale | undefined {
  const row = db().prepare("SELECT * FROM sales WHERE id = ?").get(id) as SaleRow | undefined;
  return row && fromRow(row);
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

  const fiber = getFiber();
  // A sale made in the other mode (mock vs real nodes) can't be checked by this one; leave it.
  if (sale.mode !== fiber.mode) return sale;

  const status = fromInvoiceStatus(await fiber.vendor.invoiceStatus(sale.paymentHash));
  if (status === sale.status) return sale;

  const paidAt = status === "paid" ? new Date().toISOString() : undefined;
  // Only move a sale out of "pending" once, even if two requests check it at the same moment.
  db()
    .prepare("UPDATE sales SET status = ?, paid_at = ? WHERE id = ? AND status = 'pending'")
    .run(status, paidAt ?? null, sale.id);
  return getSale(sale.id) ?? sale;
}

export function listTodaysSales(): Sale[] {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const rows = db()
    .prepare("SELECT * FROM sales WHERE created_at >= ? ORDER BY created_at DESC")
    .all(startOfToday.toISOString()) as SaleRow[];
  return rows.map(fromRow);
}
