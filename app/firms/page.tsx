import { getStaticCalls } from "@/lib/data/static-site";

export default function FirmsPage() {
  const calls = getStaticCalls();
  const firms = Object.values(
    calls.reduce<Record<string, { firm: string; calls: number; hits: number; scored: number }>>((acc, call) => {
      const firmName = call.firm ?? "Unknown firm";
      acc[firmName] ??= { firm: firmName, calls: 0, hits: 0, scored: 0 };
      acc[firmName].calls += 1;
      if (call.targetHitWithin12mo !== null && call.targetHitWithin12mo !== undefined) {
        acc[firmName].scored += 1;
        if (call.targetHitWithin12mo) acc[firmName].hits += 1;
      }
      return acc;
    }, {})
  );

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-medium uppercase text-accent">Bank and firm scoring</p>
        <h2 className="mt-2 font-serif text-4xl font-medium text-white">Firms</h2>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {firms.map((firm) => (
          <div key={firm.firm} className="rounded-[10px] border border-line bg-charcoal p-5">
            <h3 className="font-semibold text-white">{firm.firm}</h3>
            <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div>
                <div className="text-stone">Calls</div>
                <div className="text-xl font-semibold">{firm.calls}</div>
              </div>
              <div>
                <div className="text-stone">Hit rate</div>
                <div className="text-xl font-semibold">{firm.scored ? Math.round((firm.hits / firm.scored) * 100) : 0}%</div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
