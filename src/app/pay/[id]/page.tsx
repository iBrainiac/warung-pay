"use client";

// Customer page. Opened by scanning the vendor's QR code. English by default (visitors), Bahasa on tap.
// "Pay" uses the demo customer wallet on our server (simulated customer side, see README).

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { LangToggle } from "@/components/LangToggle";
import { ModeBadge } from "@/components/ModeBadge";
import { errorMessageKey, useLang, type Lang, type MessageKey } from "@/lib/i18n";
import { formatCkb, formatIdr, formatUsd } from "@/lib/money";
import type { Sale } from "@/lib/sales";

type Rates = { idrPerCkb: number; idrPerUsd: number };

export default function PayPage() {
  const params = useParams<{ id: string }>();
  const { lang, setLang, t } = useLang("en");
  const [sale, setSale] = useState<Sale | null>(null);
  const [rates, setRates] = useState<Rates | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [paying, setPaying] = useState(false);
  // Errors are stored as message keys, so they re-translate when the language changes.
  const [error, setError] = useState<MessageKey | null>(null);

  async function load() {
    const res = await fetch(`/api/invoice/${params.id}`, { cache: "no-store" }).catch(() => null);
    if (!res) return setError("err_vendor_offline");
    if (res.status === 404) return setNotFound(true);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      return setError(errorMessageKey(data.code));
    }
    const data = (await res.json()) as { sale: Sale; rates: Rates };
    setSale(data.sale);
    setRates(data.rates);
    return data.sale;
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  // After paying, check every second until the vendor's node reports "Paid" (give up after 30 s).
  useEffect(() => {
    if (!paying) return;
    let tries = 0;
    const timer = setInterval(async () => {
      tries += 1;
      const latest = await load();
      if (latest && latest.status !== "pending") {
        setPaying(false);
      } else if (tries >= 30) {
        setPaying(false);
        setError("paymentSlow");
      }
    }, 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paying]);

  async function pay() {
    setError(null);
    setPaying(true);
    const res = await fetch("/api/pay", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: params.id }),
    }).catch(() => null);
    if (!res?.ok) {
      const data = res ? await res.json().catch(() => ({})) : { code: "wallet_offline" };
      console.warn("[warung-pay] payment failed:", data.error);
      setPaying(false);
      setError(errorMessageKey(data.code));
      void load();
    }
  }

  const shell = (children: React.ReactNode) => (
    <Shell mode={sale?.mode} modeLabel={sale ? t(sale.mode === "rpc" ? "modeRpc" : "modeMock") : undefined} lang={lang} setLang={setLang}>
      {children}
    </Shell>
  );

  if (notFound) return shell(<p className="text-center text-stone-600">{t("invalidLink")}</p>);
  if (!sale || !rates) {
    return shell(
      error ? (
        <p className="rounded-xl bg-red-50 p-3 text-center text-sm text-red-700">{t(error)}</p>
      ) : (
        <p className="text-center text-stone-500">{t("loading")}</p>
      ),
    );
  }

  if (sale.status === "paid") {
    return (
      <main className="relative flex min-h-full flex-col items-center justify-center gap-4 bg-emerald-600 px-6 text-center text-white">
        <div className="absolute right-4 top-4">
          <LangToggle lang={lang} onChange={setLang} />
        </div>
        <div className="flex h-24 w-24 items-center justify-center rounded-full bg-white text-5xl text-emerald-600">
          ✓
        </div>
        <p className="text-3xl font-bold">{t("paid")}</p>
        <p className="text-lg">
          {formatIdr(sale.idr)} {t("paidTo")} {sale.shopName}
        </p>
        <p className="opacity-80">
          {formatCkb(sale.shannons)} · {formatUsd(sale.idr, rates.idrPerUsd)}
        </p>
        <p className="mt-4 text-sm opacity-80">{t("thanks")}</p>
      </main>
    );
  }

  const closed = sale.status === "expired" || sale.status === "cancelled";

  return shell(
    <>
      <div className="rounded-3xl bg-white p-6 text-center shadow-sm">
        <p className="text-stone-500">{t("payTo")}</p>
        <p className="text-xl font-bold">{sale.shopName}</p>
        <p className="mt-4 text-4xl font-bold">{formatIdr(sale.idr)}</p>
        <p className="mt-1 text-stone-500">
          {formatCkb(sale.shannons)} · {t("about")} {formatUsd(sale.idr, rates.idrPerUsd)}
        </p>
      </div>

      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{t(error)}</p>}

      {closed ? (
        <p className="rounded-xl bg-amber-50 p-4 text-center text-amber-800">{t("billExpired")}</p>
      ) : (
        <button
          onClick={pay}
          disabled={paying}
          className="rounded-2xl bg-emerald-600 py-4 text-lg font-semibold text-white shadow-sm disabled:bg-emerald-400 active:bg-emerald-700"
        >
          {paying ? t("paying") : t("payWithDemo")}
        </button>
      )}

      <p className="text-center text-xs text-stone-500">{t("footer")}</p>
    </>,
  );
}

function Shell({
  children,
  mode,
  modeLabel,
  lang,
  setLang,
}: {
  children: React.ReactNode;
  mode?: "mock" | "rpc";
  modeLabel?: string;
  lang: Lang;
  setLang: (l: Lang) => void;
}) {
  return (
    <main className="mx-auto flex min-h-full max-w-md flex-col justify-center gap-4 px-4 py-8">
      <header className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold uppercase tracking-widest text-emerald-700">Warung Pay</p>
        <div className="flex items-center gap-2">
          <ModeBadge mode={mode} label={modeLabel} />
          <LangToggle lang={lang} onChange={setLang} />
        </div>
      </header>
      {children}
    </main>
  );
}
