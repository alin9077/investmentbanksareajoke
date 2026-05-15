import { notFound } from "next/navigation";
import { CallsTable } from "@/components/CallsTable";
import { IdentityBadge } from "@/components/IdentityBadge";
import { MetricCard } from "@/components/MetricCard";
import { StockPriceChart, type ChartCall } from "@/components/StockPriceChart";
import { formatMoney } from "@/lib/data/format";
import { getDbCalls, getDbPrices, getDbStock, getDbStocks, mapDbCall, mapDbPrice } from "@/lib/db/queries";
import {
  buildStockInsightModel,
  type StockAccuracyRow,
  type StockInsightModel,
  type StockTargetRow
} from "@/lib/intelligence/stock-model";

export async function generateStaticParams() {
  const stocks = await getDbStocks();
  return stocks.map((stock) => ({ ticker: stock.ticker }));
}

export default async function StockPage({ params }: { params: Promise<{ ticker: string }> }) {
  const { ticker: rawTicker } = await params;
  const ticker = decodeURIComponent(rawTicker).toUpperCase();
  const stock = await getDbStock(ticker);
  if (!stock) notFound();

  const [dbCalls, dbPrices, stockInsight] = await Promise.all([
    getDbCalls(stock.ticker),
    getDbPrices(stock.ticker),
    buildStockInsightModel(stock.ticker)
  ]);
  const calls = dbCalls.map(mapDbCall);
  const chartCalls: ChartCall[] = calls.map((call) => ({
    callDate: call.callDate,
    callDatePrice: call.callDatePrice,
    priceTarget: call.priceTarget,
    firm: call.firm,
    analyst: call.analyst,
    rating: call.rating,
    action: call.action,
    sourceName: call.sourceName,
    targetHitWithin12mo: call.targetHitWithin12mo,
    tone: call.tone
  }));
  const reviewCalls = calls.slice(0, 100);
  const prices = dbPrices.map(mapDbPrice);
  const latestPrice = prices.at(-1);
  const scored = calls.filter((call) => call.targetHitWithin12mo !== null && call.targetHitWithin12mo !== undefined);
  const hitRate = scored.length ? Math.round((scored.filter((score) => score?.targetHitWithin12mo).length / scored.length) * 100) : 0;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm font-medium uppercase text-accent">{stock.exchange}</p>
        <h2 className="mt-2 font-serif text-5xl font-medium text-white">
          {stock.ticker} <span className="font-sans text-2xl font-medium text-stone">{stock.name}</span>
        </h2>
      </div>

      <section className="grid gap-4 md:grid-cols-3">
        <MetricCard
          label="Latest close"
          value={latestPrice ? formatMoney(latestPrice.close, latestPrice.currency ?? "USD") : "n/a"}
          detail={latestPrice ? `${latestPrice.date} · ${latestPrice.sourceSymbol ?? stock.ticker}` : "No price data"}
        />
        <MetricCard label="Tracked calls" value={calls.length} detail="Normalized analyst records" />
        <MetricCard label="12-month hit rate" value={`${hitRate}%`} detail="Bullish/bearish calls with targets" />
      </section>

      <StockPriceChart prices={prices} calls={chartCalls} />

      <section className="space-y-4">
        <div>
          <p className="text-sm font-medium uppercase text-accent">Local stock intelligence</p>
          <h3 className="mt-2 text-2xl font-semibold text-white">Who got {stock.ticker} right and wrong</h3>
          <p className="mt-2 max-w-4xl text-sm leading-6 text-silver">{stockInsight.insight}</p>
        </div>

        <StockSignalOverview model={stockInsight} />
        <TargetConsensusPanel model={stockInsight} currency={latestPrice?.currency ?? "USD"} />
        <TargetAverageLanes model={stockInsight} currency={latestPrice?.currency ?? "USD"} />
        <StockAccuracyLanes model={stockInsight} />
        <StockEvidenceTable rows={buildEvidenceRows(stockInsight)} />
      </section>

      <section className="space-y-3">
        <div className="flex flex-col gap-1 md:flex-row md:items-end md:justify-between">
          <h3 className="text-lg font-semibold text-white">Calls for review</h3>
          <p className="text-sm text-silver">
            Showing latest {reviewCalls.length.toLocaleString()} of {calls.length.toLocaleString()} calls.
          </p>
        </div>
        <CallsTable calls={reviewCalls} />
      </section>
    </div>
  );
}

function TargetConsensusPanel({ model, currency }: { model: StockInsightModel; currency: string }) {
  const summary = model.targetSummary;
  return (
    <div className="rounded-[10px] border border-line bg-charcoal p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <p className="text-xs font-medium uppercase text-stone">Price target consensus</p>
          <h4 className="mt-2 text-2xl font-semibold text-white">Average targets and dispersion</h4>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-silver">
            Based on {summary.targetCount.toLocaleString()} {summary.sampleLabel}; compares current close to the average, median, and high-low target range.
          </p>
        </div>
        <div className="rounded-full border border-line px-3 py-1 text-xs uppercase text-stone">{model.ticker}</div>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-3 xl:grid-cols-6">
        <ConsensusStat label="Average target" value={formatNullableMoney(summary.averageTarget, currency)} />
        <ConsensusStat label="Median target" value={formatNullableMoney(summary.medianTarget, currency)} />
        <ConsensusStat label="Low target" value={formatNullableMoney(summary.lowTarget, currency)} />
        <ConsensusStat label="High target" value={formatNullableMoney(summary.highTarget, currency)} />
        <ConsensusStat label="Implied upside" value={formatNullablePct(summary.impliedUpsidePct)} tone={pctTone(summary.impliedUpsidePct)} />
        <ConsensusStat label="Target spread" value={formatNullablePct(summary.targetSpreadPct)} />
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-3">
        <ToneBar label="Bullish share" value={summary.bullishShare} className="bg-accent" />
        <ToneBar label="Neutral share" value={summary.neutralShare} className="bg-silver" />
        <ToneBar label="Bearish share" value={summary.bearishShare} className="bg-stone" />
      </div>
    </div>
  );
}

function ConsensusStat({ label, value, tone = "text-white" }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-[8px] border border-line bg-obsidian px-4 py-3">
      <div className="text-xs uppercase text-stone">{label}</div>
      <div className={`mt-2 text-lg font-semibold ${tone}`}>{value}</div>
    </div>
  );
}

function ToneBar({ label, value, className }: { label: string; value: number; className: string }) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-xs">
        <span className="uppercase text-stone">{label}</span>
        <span className="font-medium text-frost">{formatPct(value)}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-pewter">
        <div className={`h-full ${className}`} style={{ width: `${clampPercent(value)}%` }} />
      </div>
    </div>
  );
}

function TargetAverageLanes({ model, currency }: { model: StockInsightModel; currency: string }) {
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <TargetAverageTable title="Analyst target averages" rows={model.analystTargetAverages} currency={currency} mode="analyst" />
      <TargetAverageTable title="Institution target averages" rows={model.institutionTargetAverages} currency={currency} mode="institution" />
    </div>
  );
}

function TargetAverageTable({ title, rows, currency, mode }: { title: string; rows: StockTargetRow[]; currency: string; mode: "analyst" | "institution" }) {
  return (
    <div className="overflow-hidden rounded-[10px] border border-line bg-charcoal">
      <div className="border-b border-line px-5 py-4">
        <div className="flex items-center justify-between gap-3">
          <h4 className="text-lg font-semibold text-white">{title}</h4>
          <span className="text-xs uppercase text-stone">avg target ranked</span>
        </div>
      </div>
      <div className="divide-y divide-line">
        {rows.slice(0, 6).map((row) => (
          <TargetAverageRow key={`${title}-${row.rank}-${row.name}-${row.institution}`} row={row} currency={currency} mode={mode} />
        ))}
        {!rows.length ? <div className="p-5 text-sm text-silver">Not enough target data for this cut yet.</div> : null}
      </div>
    </div>
  );
}

function TargetAverageRow({ row, currency, mode }: { row: StockTargetRow; currency: string; mode: "analyst" | "institution" }) {
  const primaryIdentity = mode === "analyst" ? row.identity : row.institutionIdentity;
  return (
    <div className="grid gap-4 px-5 py-4 lg:grid-cols-[minmax(0,1fr)_230px] lg:items-center">
      <div className="min-w-0">
        <div className="flex items-center gap-3">
          <IdentityBadge identity={primaryIdentity} shape={mode === "analyst" ? "circle" : "square"} label={identityLabel(primaryIdentity, row.name, row.institution)} />
          <div className="min-w-0">
            <div className="truncate font-medium text-white">{row.name}</div>
            <div className="mt-1 flex min-w-0 items-center gap-2 text-xs text-silver">
              {mode === "analyst" ? <IdentityBadge identity={row.institutionIdentity} size="sm" shape="square" label={`${row.institution} logo`} /> : null}
              <span className="truncate">{row.institution}</span>
            </div>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
          <MetricPill label="Avg target" value={formatMoney(row.averageTarget, currency)} />
          <MetricPill label="Median" value={formatMoney(row.medianTarget, currency)} />
          <MetricPill label="Latest" value={`${formatMoney(row.latestTarget, currency)} · ${row.latestRating}`} />
        </div>
      </div>
      <div>
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="uppercase text-stone">implied upside</span>
          <span className={pctTone(row.impliedUpsidePct)}>{formatNullablePct(row.impliedUpsidePct)}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <MetricPill label="Calls" value={row.calls.toLocaleString()} />
          <MetricPill label="Hit rate" value={formatPct(row.hitRate)} />
        </div>
      </div>
    </div>
  );
}

function StockSignalOverview({ model }: { model: StockInsightModel }) {
  const panels = [
    { eyebrow: "Best analyst signal", row: model.bestAnalysts[0], mode: "right" as const },
    { eyebrow: "Weakest analyst signal", row: model.worstAnalysts[0], mode: "wrong" as const },
    { eyebrow: "Best institution signal", row: model.bestInstitutions[0], mode: "right" as const },
    { eyebrow: "Weakest institution signal", row: model.worstInstitutions[0], mode: "wrong" as const }
  ];

  return (
    <div className="grid gap-3 xl:grid-cols-[1.2fr_2fr]">
      <div className="rounded-[10px] border border-line bg-charcoal p-5">
        <p className="text-xs font-medium uppercase text-stone">Scored sample</p>
        <div className="mt-4 grid grid-cols-3 gap-3">
          <StatBlock label="Calls" value={model.summary.scoredCalls.toLocaleString()} />
          <StatBlock label="Analysts" value={model.summary.analysts.toLocaleString()} />
          <StatBlock label="Firms" value={model.summary.institutions.toLocaleString()} />
        </div>
        <div className="mt-5 border-t border-line pt-4 text-sm leading-6 text-silver">
          Rankings use a minimum of {model.summary.minAnalystCalls} scored calls for analysts and {model.summary.minInstitutionCalls} for institutions.
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {panels.map((panel) => (
          <SignalPanel key={panel.eyebrow} eyebrow={panel.eyebrow} row={panel.row} mode={panel.mode} />
        ))}
      </div>
    </div>
  );
}

function StatBlock({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs uppercase text-stone">{label}</div>
      <div className="mt-1 text-2xl font-semibold text-white">{value}</div>
    </div>
  );
}

function SignalPanel({ eyebrow, row, mode }: { eyebrow: string; row?: StockAccuracyRow; mode: "right" | "wrong" }) {
  const primaryRate = row ? (mode === "right" ? row.hitRate : row.missRate) : 0;
  const secondaryRate = row ? (mode === "right" ? row.missRate : row.hitRate) : 0;
  const badge = mode === "right" ? (primaryRate > 0 ? "best" : "best available") : primaryRate > 0 ? "weakest" : "least wrong";
  return (
    <div className="rounded-[10px] border border-line bg-charcoal p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase text-stone">{eyebrow}</p>
          <div className="mt-2 flex items-center gap-3">
            {row ? <IdentityBadge identity={row.identity} shape={row.name === row.institution ? "square" : "circle"} label={identityLabel(row.identity, row.name, row.institution)} /> : null}
            <div className="min-w-0">
              <h4 className="truncate text-lg font-semibold text-white">{row?.name ?? "n/a"}</h4>
              {row?.institution && row.institution !== row.name ? (
                <div className="mt-1 flex items-center gap-2 text-sm text-silver">
                  <IdentityBadge identity={row.institutionIdentity} size="sm" shape="square" label={`${row.institution} logo`} />
                  <span className="truncate">{row.institution}</span>
                </div>
              ) : null}
            </div>
          </div>
        </div>
        <div className={`shrink-0 rounded-full border px-3 py-1 text-xs ${mode === "right" ? "border-accent text-accent" : "border-frost text-frost"}`}>
          {badge}
        </div>
      </div>
      <div className="mt-5 flex items-end justify-between gap-3">
        <div>
          <div className="text-4xl font-semibold text-white">{formatPct(primaryRate)}</div>
          <div className="mt-1 text-xs uppercase text-stone">{mode === "right" ? "hit rate" : "miss rate"}</div>
        </div>
        <div className="text-right text-sm text-silver">
          <div>{row?.scoredCalls.toLocaleString() ?? 0} calls</div>
          <div>{formatNumber(row?.avgAbsTargetErrorPct ?? 0)}% avg error</div>
        </div>
      </div>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-pewter">
        <div className={mode === "right" ? "h-full bg-accent" : "h-full bg-frost"} style={{ width: `${clampPercent(primaryRate)}%` }} />
      </div>
      <div className="mt-2 flex justify-between text-xs text-stone">
        <span>{mode === "right" ? `${row?.hits ?? 0} hits` : `${row?.misses ?? 0} misses`}</span>
        <span>{formatPct(secondaryRate)} {mode === "right" ? "miss" : "hit"}</span>
      </div>
    </div>
  );
}

function StockAccuracyLanes({ model }: { model: StockInsightModel }) {
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <AccuracyLane title="Best analyst signals" rows={model.bestAnalysts} mode="right" />
      <AccuracyLane title="Weakest analyst signals" rows={model.worstAnalysts} mode="wrong" />
      <AccuracyLane title="Best institution signals" rows={model.bestInstitutions} mode="right" />
      <AccuracyLane title="Weakest institution signals" rows={model.worstInstitutions} mode="wrong" />
    </div>
  );
}

function AccuracyLane({ title, rows, mode }: { title: string; rows: StockAccuracyRow[]; mode: "right" | "wrong" }) {
  return (
    <div className="rounded-[10px] border border-line bg-charcoal">
      <div className="border-b border-line px-5 py-4">
        <div className="flex items-center justify-between gap-3">
          <h4 className="text-lg font-semibold text-white">{title}</h4>
          <span className="text-xs uppercase text-stone">{mode === "right" ? "hit-rate ranked" : "miss-rate ranked"}</span>
        </div>
      </div>
      <div className="divide-y divide-line">
        {rows.slice(0, 5).map((row) => (
          <AccuracyLaneRow key={`${title}-${row.rank}-${row.name}-${row.institution}`} row={row} mode={mode} />
        ))}
        {!rows.length ? <div className="p-5 text-sm text-silver">Not enough scored calls for this cut yet.</div> : null}
      </div>
    </div>
  );
}

function AccuracyLaneRow({ row, mode }: { row: StockAccuracyRow; mode: "right" | "wrong" }) {
  const primaryRate = mode === "right" ? row.hitRate : row.missRate;
  return (
    <div className="grid gap-3 px-5 py-4 md:grid-cols-[minmax(0,1fr)_220px] md:items-center">
      <div className="min-w-0">
        <div className="flex items-center gap-3">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line text-xs text-stone">{row.rank}</div>
          <IdentityBadge identity={row.identity} size="sm" shape={row.name === row.institution ? "square" : "circle"} label={identityLabel(row.identity, row.name, row.institution)} />
          <div className="min-w-0">
            <div className="truncate font-medium text-white">{row.name}</div>
            <div className="mt-1 flex items-center gap-2 text-xs text-silver">
              {row.institution !== row.name ? <IdentityBadge identity={row.institutionIdentity} size="sm" shape="square" label={`${row.institution} logo`} /> : null}
              <span className="truncate">{row.institution}</span>
            </div>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
          <MetricPill label="Calls" value={row.scoredCalls.toLocaleString()} />
          <MetricPill label="Error" value={`${formatNumber(row.avgAbsTargetErrorPct)}%`} />
          <MetricPill label="Return" value={`${formatSignedNumber(row.avgForwardReturnPct)}%`} />
        </div>
      </div>
      <div>
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="uppercase text-stone">{mode === "right" ? "hit rate" : "miss rate"}</span>
          <span className={mode === "right" ? "font-semibold text-accent" : "font-semibold text-frost"}>{formatPct(primaryRate)}</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-pewter">
          <div className={mode === "right" ? "h-full bg-accent" : "h-full bg-frost"} style={{ width: `${clampPercent(primaryRate)}%` }} />
        </div>
      </div>
    </div>
  );
}

function MetricPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[6px] bg-obsidian px-3 py-2">
      <div className="text-stone">{label}</div>
      <div className="mt-1 font-medium text-frost">{value}</div>
    </div>
  );
}

function StockEvidenceTable({ rows }: { rows: EvidenceRow[] }) {
  return (
    <div className="overflow-hidden rounded-[10px] border border-line bg-charcoal">
      <div className="border-b border-line px-5 py-4">
        <h4 className="text-lg font-semibold text-white">Call evidence</h4>
        <p className="mt-1 text-sm text-silver">Exact best and worst call examples behind the top signals.</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[920px] text-left text-sm">
          <thead className="bg-obsidian text-xs uppercase text-stone">
            <tr>
              <th className="px-4 py-3 font-medium">Signal</th>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Institution</th>
              <th className="px-4 py-3 font-medium text-right">Rate</th>
              <th className="px-4 py-3 font-medium">Best call</th>
              <th className="px-4 py-3 font-medium">Worst call</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={`${row.signal}-${row.name}-${row.institution}`} className="border-t border-line">
                <td className="px-4 py-3 text-stone">{row.signal}</td>
                <td className="px-4 py-3 font-medium text-white">{row.name}</td>
                <td className="px-4 py-3 text-silver">{row.institution}</td>
                <td className="px-4 py-3 text-right text-accent">{row.rate}</td>
                <td className="px-4 py-3 text-silver">{row.bestCall ?? "n/a"}</td>
                <td className="px-4 py-3 text-silver">{row.worstCall ?? "n/a"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

type EvidenceRow = {
  signal: string;
  name: string;
  institution: string;
  rate: string;
  bestCall?: string;
  worstCall?: string;
};

function buildEvidenceRows(model: StockInsightModel): EvidenceRow[] {
  return [
    evidenceRow("Best analyst", model.bestAnalysts[0], "right"),
    evidenceRow("Weakest analyst", model.worstAnalysts[0], "wrong"),
    evidenceRow("Best institution", model.bestInstitutions[0], "right"),
    evidenceRow("Weakest institution", model.worstInstitutions[0], "wrong")
  ].filter((row): row is EvidenceRow => Boolean(row));
}

function evidenceRow(signal: string, row: StockAccuracyRow | undefined, mode: "right" | "wrong"): EvidenceRow | null {
  if (!row) return null;
  return {
    signal,
    name: row.name,
    institution: row.institution,
    rate: formatPct(mode === "right" ? row.hitRate : row.missRate),
    bestCall: row.bestCall,
    worstCall: row.worstCall
  };
}

function formatPct(value: number) {
  return new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 1 }).format(value);
}

function formatNumber(value: number) {
  return value.toFixed(1);
}

function formatSignedNumber(value: number) {
  return `${value > 0 ? "+" : ""}${value.toFixed(1)}`;
}

function formatNullableMoney(value: number | null, currency: string) {
  return value === null ? "n/a" : formatMoney(value, currency);
}

function formatNullablePct(value: number | null) {
  return value === null ? "n/a" : `${formatSignedNumber(value)}%`;
}

function pctTone(value: number | null) {
  if (value === null) return "text-silver";
  return value >= 0 ? "text-accent" : "text-frost";
}

function identityLabel(identity: { imageKind: "photo" | "logo" | "fallback" }, name: string, institution?: string) {
  if (identity.imageKind === "photo") return `${name} profile image`;
  if (identity.imageKind === "logo") return institution && institution !== name ? `${name} ${institution} logo` : `${name} logo`;
  return `${name} initials`;
}

function clampPercent(value: number) {
  return Math.max(0, Math.min(100, value * 100));
}
