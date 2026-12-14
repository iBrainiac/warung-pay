"use client";

import Link from "next/link";
import { LangToggle } from "@/components/LangToggle";
import { useLang } from "@/lib/i18n";

export default function Home() {
  const { lang, setLang, t } = useLang("en");

  return (
    <main className="mx-auto flex min-h-full max-w-md flex-col justify-center gap-8 px-6 py-12">
      <div>
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold uppercase tracking-widest text-emerald-700">Warung Pay</p>
          <LangToggle lang={lang} onChange={setLang} />
        </div>
        <h1 className="mt-2 text-3xl font-bold leading-tight">{t("heroTitle")}</h1>
        <p className="mt-3 text-stone-600">{t("heroBody")}</p>
      </div>

      <ol className="space-y-3 text-stone-700">
        {(["step1", "step2", "step3"] as const).map((k, i) => (
          <li key={k}>
            <span className="font-semibold">{i + 1}.</span> {t(k)}
          </li>
        ))}
      </ol>

      <Link
        href="/vendor"
        className="rounded-2xl bg-emerald-600 py-4 text-center text-lg font-semibold text-white shadow-sm active:bg-emerald-700"
      >
        {t("openCashier")}
      </Link>
    </main>
  );
}
