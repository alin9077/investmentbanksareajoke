import type { ReactNode } from "react";

export function MetricCard({ label, value, detail }: { label: string; value: ReactNode; detail?: string }) {
  return (
    <div className="rounded-[10px] border border-line bg-charcoal p-5">
      <p className="text-xs font-medium uppercase text-stone">{label}</p>
      <div className="mt-2 text-2xl font-semibold text-white">{value}</div>
      {detail ? <p className="mt-2 text-xs leading-5 text-silver">{detail}</p> : null}
    </div>
  );
}
