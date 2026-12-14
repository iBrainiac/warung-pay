// Shows whether payments are real (Fiber testnet) or simulated, so a demo never hides it.
export function ModeBadge({ mode, label }: { mode?: "mock" | "rpc"; label?: string }) {
  if (!mode) return null;
  return mode === "rpc" ? (
    <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800">
      {label ?? "Fiber testnet"}
    </span>
  ) : (
    <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">
      {label ?? "Simulated (mock)"}
    </span>
  );
}
