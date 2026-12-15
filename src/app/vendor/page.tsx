"use client";

import { QRCodeSVG } from "qrcode.react";
import { useCallback, useEffect, useState } from "react";
import { Keypad } from "@/components/Keypad";
import { LangToggle } from "@/components/LangToggle";
import { ModeBadge } from "@/components/ModeBadge";
import { playPaidChime, unlockAudio } from "@/lib/chime";
import { errorMessageKey, useLang, type MessageKey } from "@/lib/i18n";
import { formatCkb, formatIdr } from "@/lib/money";
import type { Sale } from "@/lib/sales";

const QUICK_AMOUNTS = [10_000, 15_000, 25_000, 50_000];
const MIN_IDR = 1_000;

type T = (key: MessageKey) => string;

interface SalesResponse {
  shopName: string;
  mode: "mock" | "rpc";
  sales: Sale[];
  totals: { count: number; idr: number; shannons: string };
}

export default function VendorPage() {
  const { lang, setLang, t, locale } = useLang("id");
  const [tab, setTab] = useState<"cashier" | "sales">("cashier");
  const [digits, setDigits] = useState("");
  const [sale, setSale] = useState<Sale | null>(null);
  const [busy, setBusy] = useState(false);
  // Errors are stored as message keys, so they re-translate when the language changes.
  const [error, setError] = useState<MessageKey | null>(null);
  const [connectionLost, setConnectionLost] = useState(false);
  const [summary, setSummary] = useState<SalesResponse | null>(null);

  const amount = Number(digits || "0");

  const loadSummary = useCallback(async () => {
    const res = await fetch("/api/sales", { cache: "no-store" });
    if (res.ok) setSummary(await res.json());
  }, []);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary, tab]);

  // While the QR is showing, ask the vendor node every second whether it has been paid.
  useEffect(() => {
    if (!sale || sale.status !== "pending") return;
    const timer = setInterval(async () => {
      const res = await fetch(`/api/invoice/${sale.id}`, { cache: "no-store" }).catch(() => null);
      // Node or server unreachable: say so, and keep trying (the customer may already have paid).
      setConnectionLost(!res?.ok);
      if (!res?.ok) return;
      const { sale: latest } = (await res.json()) as { sale: Sale };
      if (latest.status !== "pending") {
        if (latest.status === "paid") playPaidChime();
        setSale(latest);
        void loadSummary();
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [sale, loadSummary]);

  async function createQr() {
    unlockAudio(); // this tap lets the "paid" sound play later
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/invoice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idr: amount }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        console.warn("[warung-pay] create QR failed:", data.error);
        setError(errorMessageKey(data.code));
        return;
      }
      setSale(data.sale);
    } catch {
      setError("err_vendor_offline"); // our own server didn't answer
    } finally {
      setBusy(false);
    }
  }

  function newSale() {
    setSale(null);
    setDigits("");
    setError(null);
    setConnectionLost(false);
  }

  // ---------- paid ----------
  if (sale?.status === "paid") {
    return (
      <main className="flex min-h-full flex-col items-center justify-center gap-6 bg-emerald-600 px-6 text-center text-white">
        <div className="flex h-28 w-28 items-center justify-center rounded-full bg-white text-6xl text-emerald-600">
          ✓
        </div>
        <div>
          <p className="text-5xl font-black tracking-tight">{t("paidBig")}</p>
          <p className="mt-2 text-lg opacity-90">{t("paymentReceived")}</p>
        </div>
        <div>
          <p className="text-4xl font-bold">{formatIdr(sale.idr)}</p>
          <p className="mt-1 opacity-80">{formatCkb(sale.shannons)}</p>
        </div>
        <button
          onClick={newSale}
          className="mt-4 w-full max-w-xs rounded-2xl bg-white py-4 text-lg font-semibold text-emerald-700 active:bg-emerald-50"
        >
          {t("newSale")}
        </button>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-full max-w-md flex-col px-4 pb-6 pt-4">
      <header className="mb-4 flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">Warung Pay</p>
          <h1 className="text-xl font-bold">{summary?.shopName ?? "…"}</h1>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <LangToggle lang={lang} onChange={setLang} />
          <ModeBadge mode={summary?.mode} label={summary ? t(summary.mode === "rpc" ? "modeRpc" : "modeMock") : undefined} />
        </div>
      </header>

      <nav className="mb-4 grid grid-cols-2 rounded-2xl bg-stone-200 p-1 text-sm font-semibold">
        {(["cashier", "sales"] as const).map((k) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`rounded-xl py-2 ${tab === k ? "bg-white shadow-sm" : "text-stone-600"}`}
          >
            {t(k === "cashier" ? "tabCashier" : "tabSales")}
          </button>
        ))}
      </nav>

      {tab === "sales" ? (
        <SalesList summary={summary} t={t} locale={locale} />
      ) : sale ? (
        <QrPanel sale={sale} onCancel={newSale} t={t} connectionLost={connectionLost} />
      ) : (
        <section className="flex flex-1 flex-col gap-4">
          <div className="rounded-2xl bg-white p-5 text-right shadow-sm">
            <p className="text-sm text-stone-500">{t("amount")}</p>
            <p className="text-4xl font-bold tabular-nums">{formatIdr(amount)}</p>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {QUICK_AMOUNTS.map((v) => (
              <button
                key={v}
                onClick={() => setDigits(String(v))}
                className="rounded-xl bg-emerald-50 py-2 text-sm font-semibold text-emerald-800 active:bg-emerald-100"
              >
                {v / 1000}
                {t("thousandSuffix")}
              </button>
            ))}
          </div>

          <Keypad value={digits} onChange={setDigits} deleteLabel={t("deleteKey")} />

          {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{t(error)}</p>}

          <button
            onClick={createQr}
            disabled={amount < MIN_IDR || busy}
            className="mt-auto rounded-2xl bg-emerald-600 py-4 text-lg font-semibold text-white shadow-sm disabled:bg-stone-300 active:bg-emerald-700"
          >
            {busy ? t("creatingQr") : t("createQr")}
          </button>
        </section>
      )}
    </main>
  );
}

function QrPanel({
  sale,
  onCancel,
  t,
  connectionLost,
}: {
  sale: Sale;
  onCancel: () => void;
  t: T;
  connectionLost: boolean;
}) {
  const payUrl = typeof window === "undefined" ? "" : `${window.location.origin}/pay/${sale.id}`;
  const expired = sale.status === "expired" || sale.status === "cancelled";

  return (
    <section className="flex flex-1 flex-col items-center gap-4 text-center">
      <div>
        <p className="text-4xl font-bold">{formatIdr(sale.idr)}</p>
        <p className="text-stone-500">{formatCkb(sale.shannons)}</p>
      </div>

      {expired ? (
        <p className="rounded-xl bg-amber-50 p-4 text-amber-800">{t("qrExpired")}</p>
      ) : (
        <>
          <div className="rounded-3xl bg-white p-5 shadow-sm">
            <QRCodeSVG value={payUrl} size={240} marginSize={1} />
          </div>
          <p className="text-stone-600">{t("askToScan")}</p>
          {connectionLost ? (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">{t("connectionLost")}</p>
          ) : (
            <p className="flex items-center gap-2 text-sm text-stone-500">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" /> {t("waitingPayment")}
            </p>
          )}
          <a href={payUrl} target="_blank" rel="noreferrer" className="text-sm text-emerald-700 underline">
            {t("openPayLink")}
          </a>
        </>
      )}

      <button
        onClick={onCancel}
        className="mt-auto w-full rounded-2xl bg-white py-4 font-semibold text-stone-700 shadow-sm active:bg-stone-100"
      >
        {expired ? t("newSale") : t("cancel")}
      </button>

      <details className="w-full text-left text-xs text-stone-500">
        <summary className="cursor-pointer">{t("fiberInvoice")}</summary>
        <p className="mt-2 break-all font-mono">{sale.invoiceAddress}</p>
      </details>
    </section>
  );
}

const STATUS_STYLE: Record<Sale["status"], { key: MessageKey; cls: string }> = {
  paid: { key: "statusPaid", cls: "bg-emerald-100 text-emerald-800" },
  pending: { key: "statusPending", cls: "bg-stone-100 text-stone-600" },
  expired: { key: "statusExpired", cls: "bg-amber-100 text-amber-800" },
  cancelled: { key: "statusCancelled", cls: "bg-amber-100 text-amber-800" },
};

function SalesList({ summary, t, locale }: { summary: SalesResponse | null; t: T; locale: string }) {
  if (!summary) return <p className="text-center text-stone-500">{t("loading")}</p>;

  return (
    <section className="flex flex-col gap-4">
      <div className="rounded-2xl bg-emerald-600 p-5 text-white shadow-sm">
        <p className="text-sm opacity-90">
          {t("todayTotal")} · {summary.totals.count} {t("salesCount")}
        </p>
        <p className="text-3xl font-bold">{formatIdr(summary.totals.idr)}</p>
        <p className="text-sm opacity-90">{formatCkb(summary.totals.shannons)}</p>
      </div>

      {summary.sales.length === 0 ? (
        <p className="py-8 text-center text-stone-500">{t("noSales")}</p>
      ) : (
        <ul className="divide-y divide-stone-100 rounded-2xl bg-white shadow-sm">
          {summary.sales.map((s) => (
            <li key={s.id} className="flex items-center justify-between px-4 py-3">
              <div>
                <p className="font-semibold">{formatIdr(s.idr)}</p>
                <p className="text-xs text-stone-500">
                  {new Date(s.createdAt).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })} ·{" "}
                  {formatCkb(s.shannons)}
                </p>
              </div>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLE[s.status].cls}`}>
                {t(STATUS_STYLE[s.status].key)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
