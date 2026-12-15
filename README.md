# Warung Pay

Instant payments for small vendors, on Fiber Network. The vendor types a price in rupiah and shows a QR code. The customer scans it and pays, and the vendor sees **LUNAS** (paid) in about a second.

Built for the Fiber Network "Show Me the Use Case" hackathon. See [PLAN.md](PLAN.md).

## Run it

```bash
npm install
cp .env.example .env.local   # FIBER_MODE=mock by default
npm run dev                  # http://localhost:3003
```

- **Cashier (vendor):** http://localhost:3003/vendor
- **Customer page:** opened from the QR code, or with the "Buka link pembayaran" link under it

## Simulated vs real Fiber

| `FIBER_MODE` | What happens |
|---|---|
| `mock` (default) | Both Fiber nodes are simulated in memory. No nodes needed. The UI shows a **"Simulasi (mock)"** badge |
| `rpc` | Talks to two real `fnn` nodes on CKB testnet. The UI shows **"Fiber testnet"** |

To use real nodes, set them up with [FIBER-NODE-SETUP.md](FIBER-NODE-SETUP.md) (two nodes with a ready channel from node1 to node2), then in `.env.local`:

```bash
FIBER_MODE=rpc
FIBER_VENDOR_RPC_URL=http://127.0.0.1:8237   # node2: the warung, creates invoices
FIBER_PAYER_RPC_URL=http://127.0.0.1:8227    # node1: the demo customer wallet, pays
```

Restart `npm run dev`, then check both nodes are reachable: http://localhost:3003/api/health

## How a payment works

1. `POST /api/invoice {idr}`: converts rupiah to CKB at the demo rate and calls **`new_invoice`** on the vendor node. Returns a sale with a `fibt…` invoice.
2. The vendor screen shows a QR code linking to `/pay/<sale id>` and asks the server every second for the status (`GET /api/invoice/<id>`, which calls **`get_invoice`**).
3. The customer taps **Pay**: `POST /api/pay` calls **`send_payment`** on the payer node.
4. The vendor node reports the invoice as `Paid`, and the vendor screen changes to **LUNAS** with a sound.

Code: Fiber connector in [src/lib/fiber.ts](src/lib/fiber.ts), sales in [src/lib/sales.ts](src/lib/sales.ts) (SQLite via [src/lib/db.ts](src/lib/db.ts)), API in [src/app/api](src/app/api).

## What is real and what is simulated

| Part | Status |
|---|---|
| Fiber invoices and payments over a CKB testnet channel (`FIBER_MODE=rpc`) | Real |
| Customer wallet | Simulated: a demo wallet node run by the server. In production the customer pays from their own Fiber wallet |
| IDR / CKB / USD rates | Simulated: fixed demo rates (`DEMO_IDR_PER_CKB`, `DEMO_IDR_PER_USD`) |
| Sales history | Real: stored in SQLite (`data/warung.db`, set by `DATABASE_PATH`) |
| Cash-out to rupiah | Not built (roadmap) |

## Security

- Fiber node RPC has no login. Keep it on `127.0.0.1`. Never expose it to the internet.
- `FIBER_RPC_TOKEN` is sent as a bearer token, for the authenticated proxy used when hosting.
- `.env.local` is ignored by git. Node keys live outside this repo (`~/fiber-testnet`).
