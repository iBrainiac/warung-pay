"use client";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "000", "0", "⌫"] as const;
const MAX_DIGITS = 7; // up to Rp 9.999.999 typed; the API caps at Rp 5.000.000

export function Keypad({
  value,
  onChange,
  deleteLabel = "Delete",
}: {
  value: string;
  onChange: (v: string) => void;
  deleteLabel?: string;
}) {
  function press(key: (typeof KEYS)[number]) {
    if (key === "⌫") return onChange(value.slice(0, -1));
    const next = (value + key).replace(/^0+/, "");
    if (next.length <= MAX_DIGITS) onChange(next);
  }

  return (
    <div className="grid grid-cols-3 gap-2">
      {KEYS.map((k) => (
        <button
          key={k}
          type="button"
          onClick={() => press(k)}
          className="h-16 rounded-2xl bg-white text-2xl font-semibold shadow-sm active:bg-stone-200"
          aria-label={k === "⌫" ? deleteLabel : k}
        >
          {k}
        </button>
      ))}
    </div>
  );
}
