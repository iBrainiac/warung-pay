# Warung Pay

**Type the price, show the QR, get paid in a second.** Warung Pay lets small street vendors (*warung*) take instant payments over [Fiber Network](https://www.fiber.world/), with no card machine and no bank account.

**Live demo (CKB testnet): https://warungpay.duckdns.org**

Built for the Fiber Network "Show Me the Use Case" product hackathon.

---

## Try it

You need two screens: a laptop and a phone, or two browser windows.

1. **Cashier (vendor):** open **https://warungpay.duckdns.org/vendor**. The green **Fiber testnet** badge means payments are real Fiber payments on CKB testnet.
2. Tap **25rb** (Rp 25.000), then **Buat QR** (create QR).
3. **Customer:** scan the QR with a phone camera, or tap **Buka link pembayaran** (open payment link) under it.
4. Tap **Pay with demo wallet**.
5. The cashier turns green and shows **LUNAS** (paid) with a chime, usually within a second or two. The sale appears under **Penjualan hari ini** (today's sales).

Every screen has an **EN / ID** switch. The cashier starts in Bahasa Indonesia, the customer page in English.

## The problem

In Indonesia, small vendors take cash or QRIS, the national QR standard. That leaves out two groups:

- **Foreign visitors**, who often have no Indonesian bank account or e-wallet to pay with.
- **Vendors without a bank account**, who can't receive QRIS payments.

Warung Pay targets vendors in tourist areas (Bali first) and the **travellers who already hold crypto**: digital nomads and crypto-native visitors. Stablecoins, Bitcoin Lightning and card top-ups widen that group later (see [Roadmap](#roadmap)).

## Why Fiber Network

A warung sale is small: Rp 15.000–50.000, about $1–3. Fiber makes payments that size practical:

| | CKB main chain | Fiber channel |
|---|---|---|
| Speed | Seconds to confirm | **About a second** (off-chain) |
| Fee | On-chain fee per payment | **Close to zero** |
| Small payments | Each new cell needs about **61 CKB**, so a 25 CKB payment to a new cell isn't possible | **Any amount**, down to tiny ones |
| On-chain transactions | One per payment | **Two per channel** (open and close), however many payments happen in between |

The channel is opened once on-chain. After that, every sale is a Fiber invoice paid off-chain, and the two nodes simply agree on new balances.

**Measured on testnet:** a Rp 25.000 sale moved exactly 25 CKB from the customer node to the vendor node (399 → 374 CKB and 1 → 26 CKB), with no on-chain transaction.

## How it works

```
 Customer phone                    Warung Pay server                         Fiber nodes (CKB testnet)
 ──────────────                    ─────────────────                         ─────────────────────────
                     1. Buat QR    POST /api/invoice ── new_invoice ──────▶  vendor node   (receives)
 Cashier screen  ◀── QR code ───── sale saved (SQLite)
 /vendor             2. polls      GET /api/invoice/:id ─ get_invoice ────▶  vendor node
                                                                                 ▲
 Customer page   ── 3. Pay ──────▶ POST /api/pay ────── send_payment ──────▶ customer node ── channel ──┘
 /pay/:id                                                                    (demo wallet)
 Cashier screen  ◀── 4. "Paid" ─── GET /api/invoice/:id ─ get_invoice: Paid
                     LUNAS + chime
```

1. **Create:** the vendor enters an amount in rupiah. The server converts it to CKB and calls **`new_invoice`** on the vendor's Fiber node. The sale is saved with its `fibt…` invoice and payment hash.
2. **Show:** the cashier shows a QR code linking to the customer page, and asks every second whether the invoice is paid (**`get_invoice`**).
3. **Pay:** the customer taps Pay. The demo wallet node pays the invoice with **`send_payment`** through the channel.
4. **Confirm:** the vendor node reports the invoice as **`Paid`**. The cashier shows LUNAS, and the sale counts towards today's total.

| Fiber RPC call | Node | Where in the code |
|---|---|---|
| `new_invoice` | vendor | [src/lib/fiber.ts](src/lib/fiber.ts) `createInvoice`, called from [src/lib/sales.ts](src/lib/sales.ts) |
| `get_invoice` | vendor | `invoiceStatus`, called by `refreshSale` |
| `send_payment` | customer (demo wallet) | `pay`, called from [src/app/api/pay/route.ts](src/app/api/pay/route.ts) |
| `get_payment`, `node_info` | both | status and health checks |

## What is real and what is simulated

| Part | Status |
|---|---|
| Fiber invoices and payments through real channels on CKB testnet | **Real** |
| Vendor node, channels, balances | **Real** (two `fnn` v0.10.1 nodes on the server) |
| Sales history | **Real**, stored in SQLite |
| Customer wallet | **Simulated:** a demo wallet node on the server pays on the customer's behalf. In production, the customer pays from their own Fiber wallet |
| IDR / CKB / USD exchange rates | **Simulated:** fixed demo rates (Rp 1.000 = 1 CKB, Rp 16.000 = $1), set in `.env` |
| Cash-out to rupiah | **Not built** (roadmap) |

The app can also run fully simulated (`FIBER_MODE=mock`) for development without nodes. The UI then shows an amber **Simulasi (mock)** badge instead of the green Fiber testnet badge.

## Features

- **Cashier:** rupiah keypad with quick amounts, QR code, live "waiting for payment" status, full-screen LUNAS/PAID with a sound, today's sales list and total.
- **Customer page:** shop name, amount in IDR, CKB and approximate USD, one-tap pay, paid and expired screens.
- **English and Bahasa Indonesia**, chosen per device.
- **Clear errors** in both languages: node offline, not enough balance or no route, expired bill, already paid. A paid bill can't be paid twice.
- **Invoices expire** after 10 minutes (configurable).

## Tech stack

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS, `qrcode.react`, SQLite (`better-sqlite3`), Fiber Network node `fnn` v0.10.1 (JSON-RPC), CKB testnet.

## Run it locally

Requires Node.js 20.9 or newer.

### Simulated (no nodes, 2 minutes)
```bash
git clone <this repo> && cd warung-pay
npm install
cp .env.example .env.local      # FIBER_MODE=mock
npm run dev                     # http://localhost:3003/vendor
```

### With real Fiber nodes (CKB testnet)
You need two Fiber nodes with a ready channel from the customer node to the vendor node. Condensed from the official [Basic Transfer guide](https://www.fiber.world/docs/quick-start/basic-transfer):

1. Download `fnn` v0.10.1 for your platform from the [Fiber releases](https://github.com/nervosnetwork/fiber/releases/tag/v0.10.1) and `ckb-cli` from the [ckb-cli releases](https://github.com/nervosnetwork/ckb-cli/releases).
2. Make two node folders, each with a copy of `config/testnet/config.yml`. In the second, change the ports: network `8228` → `8238`, RPC `127.0.0.1:8227` → `127.0.0.1:8237`.
3. Create a key per node (`ckb-cli account new`, then `ckb-cli account export --lock-arg … --extended-privkey-path …`) and write its first line, without `0x`, to `<node>/ckb/key`.
4. Fund both testnet addresses at the [faucet](https://faucet.nervos.org/).
5. Start each node: `FIBER_SECRET_KEY_PASSWORD=… ./fnn -c config.yml -d .`
6. From the customer node (RPC 8227): `connect_peer` to `/ip4/127.0.0.1/tcp/8238`, then `open_channel` with the vendor node's `pubkey` and a `funding_amount` (for example `0xba43b7400` = 500 CKB). Wait for `list_channels` to show `ChannelReady`.
7. In `.env.local`:
   ```bash
   FIBER_MODE=rpc
   FIBER_VENDOR_RPC_URL=http://127.0.0.1:8237   # vendor node: creates invoices
   FIBER_PAYER_RPC_URL=http://127.0.0.1:8227    # customer node (demo wallet): pays
   ```
8. `npm run dev`, then check http://localhost:3003/api/health shows both nodes `"ok": true`.

To test from a phone on the same Wi-Fi, open `http://<your computer's IP>:3003/vendor` on the laptop (so the QR contains that address) and add the IP to `allowedDevOrigins` in [next.config.mjs](next.config.mjs).

### Settings (`.env.local`)
| Variable | Default | Meaning |
|---|---|---|
| `FIBER_MODE` | `mock` | `mock` (simulated) or `rpc` (real nodes) |
| `FIBER_VENDOR_RPC_URL` | `http://127.0.0.1:8237` | Vendor node RPC |
| `FIBER_PAYER_RPC_URL` | `http://127.0.0.1:8227` | Demo customer wallet node RPC |
| `FIBER_CURRENCY` | `Fibt` | `Fibt` testnet, `Fibb` mainnet |
| `INVOICE_EXPIRY_SECONDS` | `600` | How long a QR stays payable |
| `SHOP_NAME` | `Warung Bu Sri` | Shown to customers |
| `DATABASE_PATH` | `./data/warung.db` | SQLite file, created automatically |
| `DEMO_IDR_PER_CKB` / `DEMO_IDR_PER_USD` | `1000` / `16000` | Demo exchange rates |

## How the live demo is hosted

One Ubuntu server runs everything:

- The app with `next start`, kept alive by **pm2**, on `127.0.0.1:3003`.
- Two `fnn` testnet nodes, also under pm2, with their RPC on `127.0.0.1` only.
- **Caddy** in front for HTTPS (`reverse_proxy 127.0.0.1:3003`).
- SQLite database outside the code folder.

The app reaches the nodes over localhost, so **no node RPC port is exposed to the internet** and no proxy or extra service is needed.

## Project structure

```
src/
  app/
    vendor/page.tsx          cashier: keypad, QR, LUNAS, today's sales
    pay/[id]/page.tsx        customer payment page
    api/invoice/route.ts     POST: create a sale + Fiber invoice
    api/invoice/[id]/route.ts  GET: sale status (asks the vendor node)
    api/pay/route.ts         POST: demo wallet pays the invoice
    api/sales/route.ts       GET: today's sales and totals
    api/health/route.ts      GET: are both nodes reachable?
  lib/
    fiber.ts                 Fiber JSON-RPC client (real) + simulated nodes (mock)
    sales.ts                 sales logic and status updates
    db.ts                    SQLite setup
    money.ts                 IDR ↔ CKB ↔ shannons conversion and formatting
    i18n.ts                  English / Bahasa Indonesia text
    http.ts                  error codes for the API
    chime.ts                 "paid" sound (Web Audio, no audio file)
  components/                Keypad, LangToggle, ModeBadge
```

## Security notes

- Fiber node RPC has no authentication. It must stay on `127.0.0.1` and never be exposed publicly.
- `.env.local`, the database and all key material are excluded from git. Node keys live outside the repository.
- This is a **testnet demo**. The demo wallet pays from the server's own node, so anyone with the link can pay test invoices. That only moves testnet CKB between the demo's own two nodes.

## Regulation and risks

We want to be upfront about what stands between this demo and a real launch.

### Regulation in Indonesia
- **Payments inside Indonesia must be in rupiah.** Under the Currency Law (Law No. 7 of 2011), crypto can't be used as a means of payment, even though it's legal to hold and trade as an asset (supervised by OJK). Authorities in Bali have publicly warned foreigners against paying with crypto.
- **What this means for Warung Pay:** it can't launch in Indonesia as "pay the warung in crypto". This demo runs on **testnet only**, with no real money.
- **Our path to launch:** Warung Pay becomes the **Fiber payment layer behind a licensed partner** (a licensed payment provider or crypto exchange). The customer pays over Fiber in a stablecoin, the partner settles the vendor **in rupiah**, and prices are already shown in rupiah. Until such a partner is in place, a launch would start in markets where crypto payments to merchants are allowed.

### Other risks
| Risk | Why it matters | How we'd handle it |
|---|---|---|
| **Small first market** | Few tourists hold crypto in a Fiber wallet today | Start with crypto-native travellers in one area (Bali); grow with Lightning interoperability and card top-ups |
| **Price swings** | A vendor paid in CKB could lose value before cashing out | **Stablecoin (RUSD) channels**, and rupiah settlement through the partner |
| **No customer wallet yet** | The demo pays from a server-side wallet | A Fiber wallet on the customer's phone, or paying the raw invoice from any Fiber wallet |
| **Channel liquidity** | A vendor can only receive as much as its channels allow | A hosted Fiber service (LSP) that opens and tops up channels for vendors |
| **Node uptime and key custody** | If the node is down, the vendor can't get paid; lost keys mean lost funds | Hosted, monitored nodes run by the partner, with key backup |
| **Vendor trust and habit** | Vendors trust cash and QRIS | Start through vendor associations, and keep the flow as simple as QRIS (type price, show QR) |

## Roadmap

1. **Stablecoin channels** (Fiber supports UDT channels such as RUSD), so vendors are paid in a stable value instead of CKB.
2. **Real customer wallets:** a Fiber wallet on the customer's phone (Fiber has a WebAssembly build for browsers), or "bring your own wallet" by paying the raw `fibt…` invoice from any Fiber node.
3. **Vendor payout to their own CKB wallet** (via CCC), so earnings land in the vendor's wallet when the channel settles.
4. **Bitcoin Lightning interoperability**, so travellers who already use Lightning can pay.
5. **Card or bank top-ups** through a partner, for ordinary tourists.
6. **Cash-out to rupiah** through a local partner.
7. **Vendor accounts and onboarding** for many shops, starting with one tourist area (Ubud) through vendor associations.
