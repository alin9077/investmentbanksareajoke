import { getStaticCalls } from "@/lib/data/static-site";

export default function AnalystsPage() {
  const calls = getStaticCalls();
  const rows = Object.values(
    calls.reduce<Record<string, { analyst: string; calls: number; hits: number; scored: number; firms: Set<string> }>>((acc, call) => {
      const analystName = call.analyst ?? "Unknown analyst";
      const key = analystName;
      acc[key] ??= { analyst: analystName, calls: 0, hits: 0, scored: 0, firms: new Set<string>() };
      acc[key].calls += 1;
      acc[key].firms.add(call.firm ?? "Unknown firm");
      if (call.targetHitWithin12mo !== null && call.targetHitWithin12mo !== undefined) {
        acc[key].scored += 1;
        if (call.targetHitWithin12mo) acc[key].hits += 1;
      }
      return acc;
    }, {})
  );

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-medium uppercase text-accent">Accuracy leaderboard</p>
        <h2 className="mt-2 font-serif text-4xl font-medium text-white">Analysts</h2>
      </div>
      <div className="rounded-[10px] border border-line bg-charcoal">
        {rows.map((row) => (
          <div key={row.analyst} className="grid gap-3 border-b border-line px-4 py-3 text-sm last:border-b-0 md:grid-cols-4">
            <div className="font-medium text-white">{row.analyst}</div>
            <div className="text-silver">{Array.from(row.firms).join(", ")}</div>
            <div className="text-silver">{row.calls} calls</div>
            <div className="font-medium text-accent">{row.scored ? Math.round((row.hits / row.scored) * 100) : 0}% hit rate</div>
          </div>
        ))}
      </div>
    </div>
  );
}
