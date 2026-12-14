"use client";

import type { Lang } from "@/lib/i18n";

export function LangToggle({ lang, onChange }: { lang: Lang; onChange: (l: Lang) => void }) {
  return (
    <div className="flex rounded-full bg-stone-200 p-0.5 text-xs font-semibold" role="group" aria-label="Language">
      {(["id", "en"] as const).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => onChange(l)}
          aria-pressed={lang === l}
          className={`rounded-full px-2.5 py-1 ${lang === l ? "bg-white shadow-sm" : "text-stone-500"}`}
        >
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
