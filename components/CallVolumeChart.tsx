"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Row = {
  ticker: string;
  callCount: number;
  scoredCount: number;
};

export function CallVolumeChart({ rows }: { rows: Row[] }) {
  const data = [...rows].sort((a, b) => b.callCount - a.callCount).slice(0, 14);

  return (
    <div className="h-[430px] rounded-[10px] border border-line bg-charcoal p-5">
      <div className="mb-5">
        <p className="text-xs font-medium uppercase text-stone">Coverage density</p>
        <h3 className="mt-1 text-2xl font-semibold text-white">Most-covered stocks</h3>
      </div>
      <ResponsiveContainer width="100%" height="82%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="#1c1d22" vertical={false} />
          <XAxis dataKey="ticker" tick={{ fontSize: 12, fill: "#777a88" }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 12, fill: "#777a88" }} axisLine={false} tickLine={false} width={44} />
          <Tooltip content={<CallVolumeTooltip />} cursor={{ fill: "rgba(255, 255, 255, 0.03)" }} />
          <Bar dataKey="callCount" fill="#cc9166" radius={[10, 10, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function CallVolumeTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="rounded-[10px] border border-line bg-obsidian p-3 text-sm">
      <div className="font-semibold text-white">{label}</div>
      <div className="mt-2 text-silver">{row.callCount} collected calls</div>
      <div className="text-silver">{row.scoredCount} scored calls</div>
    </div>
  );
}
