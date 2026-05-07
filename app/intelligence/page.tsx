import { LocalQueryConsole } from "@/components/LocalQueryConsole";
import { getStaticAccuracyTables, type StaticAccuracyRow } from "@/lib/data/static-site";

export default function IntelligencePage() {
  const tables = getStaticAccuracyTables();
  const items = [
    {
      rank: 1,
      title: "Static public demo",
      question: "What can GitHub Pages show?",
      category: "Pages",
      answer: "The public site renders checked-in seed calls and generated price histories. Run the project locally with a database for live collectors and richer local intelligence.",
      whyItMatters: "GitHub Pages does not run server code, databases, or local LLM calls.",
      confidence: "high",
      rows: []
    }
  ];

  return (
    <div className="space-y-6">
      <LocalQueryConsole initialItems={items} />

      <section className="space-y-4">
        <div>
          <p className="text-sm font-medium uppercase text-accent">Top-100 scored universe</p>
          <h2 className="mt-2 font-serif text-5xl font-medium text-white">Analyst accountability tables</h2>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-silver">
            Deterministic analysis of the top-{tables.summary.universeStockCount} stock universe, broken down by institution and named analyst.
            Hit rate measures whether the target was reached within 12 months; target error measures distance from the 12-month ending price.
          </p>
        </div>

        <AnalysisSummaryTable tables={tables} />
        {tables.unscoredStocks.length ? <CoverageGapTable rows={tables.unscoredStocks} /> : null}

        <AccuracyTable
          title="Most right analysts"
          description="Ranked by hit rate, average target error, and sample size."
          rows={tables.bestAnalysts}
          nameLabel="Analyst"
        />
        <AccuracyTable
          title="Most wrong analysts"
          description="Ranked by miss rate, average target error, and sample size."
          rows={tables.worstAnalysts}
          nameLabel="Analyst"
        />
        <AccuracyTable
          title="Most right institutions"
          description="Firm-level view of whose published targets have been most useful."
          rows={tables.bestInstitutions}
          nameLabel="Institution"
          hideInstitution
        />
        <AccuracyTable
          title="Most wrong institutions"
          description="Firm-level view of repeat misses and target error."
          rows={tables.worstInstitutions}
          nameLabel="Institution"
          hideInstitution
        />
        <AccuracyTable
          title="Analyst by institution volume"
          description="Named analyst and institution pairs with the largest scored sample."
          rows={tables.analystInstitutionPairs}
          nameLabel="Analyst"
        />
      </section>
    </div>
  );
}

function AnalysisSummaryTable({ tables }: { tables: ReturnType<typeof getStaticAccuracyTables> }) {
  return (
    <div className="overflow-hidden rounded-[10px] border border-line bg-charcoal">
      <table className="w-full text-left text-sm">
        <thead className="bg-obsidian text-xs uppercase text-stone">
          <tr>
            <th className="px-4 py-3 font-medium">Universe stocks</th>
            <th className="px-4 py-3 font-medium">Stocks with scored calls</th>
            <th className="px-4 py-3 font-medium">Scored calls</th>
            <th className="px-4 py-3 font-medium">Analysts</th>
            <th className="px-4 py-3 font-medium">Institutions</th>
            <th className="px-4 py-3 font-medium">Minimum sample</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-t border-line">
            <td className="px-4 py-3 font-semibold text-white">{tables.summary.universeStockCount.toLocaleString()}</td>
            <td className="px-4 py-3 font-semibold text-white">{tables.summary.scoredStockCount.toLocaleString()}</td>
            <td className="px-4 py-3 font-semibold text-white">{tables.summary.scoredCalls.toLocaleString()}</td>
            <td className="px-4 py-3 font-semibold text-white">{tables.summary.analystCount.toLocaleString()}</td>
            <td className="px-4 py-3 font-semibold text-white">{tables.summary.institutionCount.toLocaleString()}</td>
            <td className="px-4 py-3 font-semibold text-white">
              {tables.summary.minAnalystCalls} analyst / {tables.summary.minInstitutionCalls} firm
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function CoverageGapTable({ rows }: { rows: Array<{ ticker: string; name: string }> }) {
  return (
    <div className="overflow-hidden rounded-[10px] border border-line bg-charcoal">
      <div className="border-b border-line px-4 py-3">
        <h3 className="text-lg font-semibold text-white">Top-100 stocks without scored calls</h3>
        <p className="mt-1 text-sm text-silver">These stocks are in the universe, but are excluded from accuracy rankings until scored targets exist.</p>
      </div>
      <table className="w-full text-left text-sm">
        <thead className="bg-obsidian text-xs uppercase text-stone">
          <tr>
            <th className="px-4 py-3 font-medium">Ticker</th>
            <th className="px-4 py-3 font-medium">Company</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.ticker} className="border-t border-line">
              <td className="px-4 py-3 font-medium text-white">{row.ticker}</td>
              <td className="px-4 py-3 text-silver">{row.name}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function AccuracyTable({
  title,
  description,
  rows,
  nameLabel,
  hideInstitution = false
}: {
  title: string;
  description: string;
  rows: StaticAccuracyRow[];
  nameLabel: string;
  hideInstitution?: boolean;
}) {
  return (
    <div className="overflow-hidden rounded-[10px] border border-line bg-charcoal">
      <div className="border-b border-line px-4 py-3">
        <h3 className="text-lg font-semibold text-white">{title}</h3>
        <p className="mt-1 text-sm text-silver">{description}</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[980px] text-left text-sm">
          <thead className="bg-obsidian text-xs uppercase text-stone">
            <tr>
              <th className="px-4 py-3 font-medium">#</th>
              <th className="px-4 py-3 font-medium">{nameLabel}</th>
              {!hideInstitution ? <th className="px-4 py-3 font-medium">Institution</th> : null}
              <th className="px-4 py-3 font-medium text-right">Calls</th>
              <th className="px-4 py-3 font-medium text-right">Hits</th>
              <th className="px-4 py-3 font-medium text-right">Misses</th>
              <th className="px-4 py-3 font-medium text-right">Hit rate</th>
              <th className="px-4 py-3 font-medium text-right">Miss rate</th>
              <th className="px-4 py-3 font-medium text-right">Avg target error</th>
              <th className="px-4 py-3 font-medium text-right">Avg forward return</th>
              <th className="px-4 py-3 font-medium text-right">Avg target upside</th>
              <th className="px-4 py-3 font-medium text-right">Bull misses</th>
              <th className="px-4 py-3 font-medium text-right">Bear misses</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={`${title}-${row.rank}-${row.name}-${row.institution}`} className="border-t border-line">
                <td className="px-4 py-3 text-stone">{row.rank}</td>
                <td className="px-4 py-3 font-medium text-white">{row.name}</td>
                {!hideInstitution ? <td className="px-4 py-3 text-silver">{row.institution}</td> : null}
                <td className="px-4 py-3 text-right text-silver">{row.scoredCalls.toLocaleString()}</td>
                <td className="px-4 py-3 text-right text-silver">{row.hits.toLocaleString()}</td>
                <td className="px-4 py-3 text-right text-silver">{row.misses.toLocaleString()}</td>
                <td className="px-4 py-3 text-right font-medium text-accent">{formatPct(row.hitRate)}</td>
                <td className="px-4 py-3 text-right text-silver">{formatPct(row.missRate)}</td>
                <td className="px-4 py-3 text-right text-silver">{formatSignedPct(row.avgAbsTargetErrorPct, false)}</td>
                <td className="px-4 py-3 text-right text-silver">{formatSignedPct(row.avgForwardReturnPct)}</td>
                <td className="px-4 py-3 text-right text-silver">{formatSignedPct(row.avgTargetUpsidePct)}</td>
                <td className="px-4 py-3 text-right text-silver">{row.bullishMisses.toLocaleString()}</td>
                <td className="px-4 py-3 text-right text-silver">{row.bearishMisses.toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function formatPct(value: number) {
  return new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 1 }).format(value);
}

function formatSignedPct(value: number, signed = true) {
  const prefix = signed && value > 0 ? "+" : "";
  return `${prefix}${value.toFixed(1)}%`;
}
