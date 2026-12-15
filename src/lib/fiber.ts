// Fiber connector. Two nodes:
//   vendor: the warung's node. Creates invoices and reports whether they are paid.
//   payer:  the demo customer wallet (simulated customer side). Pays invoices.
//
// FIBER_MODE=rpc  talks to real fnn nodes over JSON-RPC (new_invoice, get_invoice, send_payment, get_payment).
// FIBER_MODE=mock simulates both nodes in memory so the UI can be built without nodes.
//
// Server-side only: route handlers import this, client components never do.

import { randomBytes } from "node:crypto";
import { config } from "./config";
import { toHex } from "./money";

export type InvoiceStatus = "Open" | "Cancelled" | "Expired" | "Received" | "Paid";
export type PaymentStatus = "Created" | "Inflight" | "Success" | "Failed";

export interface CreatedInvoice {
  invoiceAddress: string; // fibt... string the payer pays
  paymentHash: string;
}

export interface PaymentResult {
  paymentHash: string;
  status: PaymentStatus;
  error?: string;
}

export interface VendorNode {
  createInvoice(p: { amountShannons: bigint; description: string; expirySeconds: number }): Promise<CreatedInvoice>;
  invoiceStatus(paymentHash: string): Promise<InvoiceStatus>;
  info(): Promise<unknown>;
}

export interface PayerNode {
  pay(invoiceAddress: string): Promise<PaymentResult>;
  paymentStatus(paymentHash: string): Promise<PaymentResult>;
  info(): Promise<unknown>;
}

export class FiberError extends Error {
  /** true when the node could not be reached at all (stopped, wrong URL, network). */
  readonly unreachable: boolean;
  readonly code?: number;

  constructor(message: string, opts: { code?: number; unreachable?: boolean } = {}) {
    super(message);
    this.name = "FiberError";
    this.code = opts.code;
    this.unreachable = opts.unreachable ?? false;
  }
}

// ---------- real nodes (JSON-RPC) ----------

async function rpcCall<T>(url: string, method: string, params?: unknown): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (config.rpcToken) headers.Authorization = `Bearer ${config.rpcToken}`;

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify({ jsonrpc: "2.0", id: Date.now(), method, params: params === undefined ? [] : [params] }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch (e) {
    throw new FiberError(`Cannot reach Fiber node at ${url} (${method}): ${(e as Error).message}`, {
      unreachable: true,
    });
  }
  if (!res.ok) {
    throw new FiberError(`Fiber node at ${url} answered HTTP ${res.status} to ${method}`, {
      unreachable: res.status >= 500,
    });
  }

  const body = (await res.json()) as { result?: T; error?: { code: number; message: string } };
  if (body.error) throw new FiberError(`${method} failed: ${body.error.message}`, { code: body.error.code });
  return body.result as T;
}

interface RpcPayment {
  payment_hash: string;
  status: PaymentStatus;
  failed_error?: string | null;
}

function toPaymentResult(r: RpcPayment): PaymentResult {
  return { paymentHash: r.payment_hash, status: r.status, error: r.failed_error ?? undefined };
}

function rpcVendor(url: string): VendorNode {
  return {
    async createInvoice({ amountShannons, description, expirySeconds }) {
      const r = await rpcCall<{ invoice_address: string; invoice: { data?: { payment_hash?: string } } }>(
        url,
        "new_invoice",
        {
          amount: toHex(amountShannons),
          currency: config.currency,
          description,
          expiry: toHex(BigInt(expirySeconds)),
        },
      );
      const paymentHash = r.invoice?.data?.payment_hash;
      if (!r.invoice_address || typeof paymentHash !== "string") {
        throw new FiberError("new_invoice returned an unexpected response (no invoice_address or payment_hash)");
      }
      return { invoiceAddress: r.invoice_address, paymentHash };
    },
    async invoiceStatus(paymentHash) {
      const r = await rpcCall<{ status: InvoiceStatus }>(url, "get_invoice", { payment_hash: paymentHash });
      return r.status;
    },
    info: () => rpcCall(url, "node_info"),
  };
}

function rpcPayer(url: string): PayerNode {
  return {
    async pay(invoiceAddress) {
      return toPaymentResult(await rpcCall<RpcPayment>(url, "send_payment", { invoice: invoiceAddress }));
    },
    async paymentStatus(paymentHash) {
      return toPaymentResult(await rpcCall<RpcPayment>(url, "get_payment", { payment_hash: paymentHash }));
    },
    info: () => rpcCall(url, "node_info"),
  };
}

// ---------- simulated nodes (FIBER_MODE=mock) ----------

interface MockInvoice {
  invoiceAddress: string;
  paymentHash: string;
  amountShannons: bigint;
  expiresAt: number;
  status: InvoiceStatus;
}

const g = globalThis as unknown as { __warungMockInvoices?: Map<string, MockInvoice> };
const mockInvoices = (g.__warungMockInvoices ??= new Map());

function mockStatus(inv: MockInvoice): InvoiceStatus {
  if (inv.status === "Open" && Date.now() > inv.expiresAt) inv.status = "Expired";
  return inv.status;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const mockVendor: VendorNode = {
  async createInvoice({ amountShannons, expirySeconds }) {
    const paymentHash = "0x" + randomBytes(32).toString("hex");
    const invoiceAddress = "fibt_mock_" + paymentHash.slice(2, 26);
    mockInvoices.set(paymentHash, {
      invoiceAddress,
      paymentHash,
      amountShannons,
      expiresAt: Date.now() + expirySeconds * 1000,
      status: "Open",
    });
    return { invoiceAddress, paymentHash };
  },
  async invoiceStatus(paymentHash) {
    const inv = mockInvoices.get(paymentHash);
    // Mock invoices live in memory; after a restart they're gone and can no longer be paid.
    if (!inv) return "Expired";
    return mockStatus(inv);
  },
  info: async () => ({ mock: true, role: "vendor" }),
};

const mockPayer: PayerNode = {
  async pay(invoiceAddress) {
    const inv = [...mockInvoices.values()].find((i) => i.invoiceAddress === invoiceAddress);
    if (!inv) return { paymentHash: "", status: "Failed", error: "invoice not found" };
    if (mockStatus(inv) !== "Open") {
      return { paymentHash: inv.paymentHash, status: "Failed", error: `invoice is ${inv.status}` };
    }
    await sleep(500); // feel of a real off-chain payment
    inv.status = "Paid";
    return { paymentHash: inv.paymentHash, status: "Success" };
  },
  async paymentStatus(paymentHash) {
    const inv = mockInvoices.get(paymentHash);
    if (!inv) return { paymentHash, status: "Failed", error: "payment not found" };
    return { paymentHash, status: inv.status === "Paid" ? "Success" : "Created" };
  },
  info: async () => ({ mock: true, role: "payer" }),
};

// ---------- pick by mode ----------

export function getFiber(): { mode: typeof config.mode; vendor: VendorNode; payer: PayerNode } {
  if (config.mode === "rpc") {
    return { mode: "rpc", vendor: rpcVendor(config.vendorRpcUrl), payer: rpcPayer(config.payerRpcUrl) };
  }
  return { mode: "mock", vendor: mockVendor, payer: mockPayer };
}
