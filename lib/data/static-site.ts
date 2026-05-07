import { analystCalls } from "./analyst-calls";
import { getDashboardStats, sourceCandidates } from "./dashboard";
import { generatePriceHistory, getPriceOnOrAfter } from "./prices";
import { pilotTickers, stockUniverse, type StockSeed } from "./stocks";
import type { AnalystCall } from "./types";
import { scoreAnalystCall } from "@/lib/scoring/accuracy";

export function getStaticStocks() {
  return stockUniverse;
}

export function getStaticStats() {
  return getDashboardStats();
}

export function getStaticCalls(ticker?: string): AnalystCall[] {
  const calls = ticker ? analystCalls.filter((call) => call.ticker === ticker) : analystCalls;
  return calls
    .map((call) => ({
      ...call,
      ...scoreAnalystCall(call, generatePriceHistory(call.ticker))
    }))
    .sort((a, b) => b.callDate.localeCompare(a.callDate));
}

export function getStaticStock(rawTicker: string) {
  const ticker = rawTicker.toUpperCase();
  return stockUniverse.find((stock) => stock.ticker === ticker || stock.aliases?.some((alias) => alias.toUpperCase() === ticker));
}

export function getStaticPrices(ticker: string) {
  return generatePriceHistory(ticker);
}

export function getStaticSources() {
  return sourceCandidates;
}

export function getStaticCoverageRows() {
  return stockUniverse.map((stock) => {
    const calls = getStaticCalls(stock.ticker);
    const sourceNames = new Set(calls.map((call) => call.sourceName).filter(Boolean));
    const missingFieldCount = calls.filter((call) => !call.analyst || !call.firm || !call.priceTarget || !call.rating || !call.sourceUrl).length;
    const scoredCount = calls.filter((call) => call.targetHitWithin12mo !== undefined).length;
    const latestCallDate = calls[0]?.callDate ?? null;
    const prices = generatePriceHistory(stock.ticker);
    const readiness = calls.length === 0 ? "missing" : sourceNames.size < 2 || missingFieldCount > 0 ? "weak" : "ready";

    return {
      ticker: stock.ticker,
      name: stock.name,
      exchange: stock.exchange,
      callCount: calls.length,
      sourceCount: sourceNames.size,
      sources: Array.from(sourceNames).join(", ") || "none",
      scoredCount,
      missingFieldCount,
      latestCallDate,
      priceRows: prices.length,
      priceSources: pilotTickers.includes(stock.ticker) ? "generated seed" : "none",
      readiness
    };
  });
}

export type StaticAccuracyRow = {
  rank: number;
  name: string;
  institution: string;
  scoredCalls: number;
  hits: number;
  misses: number;
  hitRate: number;
  missRate: number;
  avgAbsTargetErrorPct: number;
  avgForwardReturnPct: number;
  avgTargetUpsidePct: number;
  bullishMisses: number;
  bearishMisses: number;
  bestCall?: string;
  worstCall?: string;
};

export function getStaticAccuracyTables() {
  const calls = getStaticCalls().filter((call) => call.priceTarget && call.callDatePrice && call.targetHitWithin12mo !== undefined);
  const analystRows = buildAccuracyRows(calls, (call) => `${call.analyst}::${call.firm}`, (call) => call.analyst, (call) => call.firm);
  const firmRows = buildAccuracyRows(calls, (call) => call.firm, (call) => call.firm, (call) => call.firm);
  const scoredTickers = new Set(calls.map((call) => call.ticker));

  return {
    summary: {
      scoredCalls: calls.length,
      universeStockCount: stockUniverse.length,
      scoredStockCount: scoredTickers.size,
      analystCount: new Set(calls.map((call) => call.analyst)).size,
      institutionCount: new Set(calls.map((call) => call.firm)).size,
      minAnalystCalls: 1,
      minInstitutionCalls: 1
    },
    unscoredStocks: stockUniverse.filter((stock) => !scoredTickers.has(stock.ticker)).map(({ ticker, name }) => ({ ticker, name })),
    bestAnalysts: [...analystRows].sort((a, b) => b.hitRate - a.hitRate || b.scoredCalls - a.scoredCalls),
    worstAnalysts: [...analystRows].sort((a, b) => b.missRate - a.missRate || b.scoredCalls - a.scoredCalls),
    bestInstitutions: [...firmRows].sort((a, b) => b.hitRate - a.hitRate || b.scoredCalls - a.scoredCalls),
    worstInstitutions: [...firmRows].sort((a, b) => b.missRate - a.missRate || b.scoredCalls - a.scoredCalls),
    analystInstitutionPairs: analystRows
  };
}

export function getStaticStockInsight(stock: StockSeed) {
  const calls = getStaticCalls(stock.ticker).filter((call) => call.priceTarget && call.callDatePrice && call.targetHitWithin12mo !== undefined);
  const bestAnalysts = buildStockRows(calls, (call) => `${call.analyst}::${call.firm}`, (call) => call.analyst, (call) => call.firm).sort(
    (a, b) => b.hitRate - a.hitRate || b.scoredCalls - a.scoredCalls
  );
  const worstAnalysts = [...bestAnalysts].sort((a, b) => b.missRate - a.missRate || b.scoredCalls - a.scoredCalls);
  const bestInstitutions = buildStockRows(calls, (call) => call.firm, (call) => call.firm, (call) => call.firm).sort(
    (a, b) => b.hitRate - a.hitRate || b.scoredCalls - a.scoredCalls
  );
  const worstInstitutions = [...bestInstitutions].sort((a, b) => b.missRate - a.missRate || b.scoredCalls - a.scoredCalls);

  return {
    ticker: stock.ticker,
    company: stock.name,
    summary: {
      scoredCalls: calls.length,
      analysts: new Set(calls.map((call) => call.analyst)).size,
      institutions: new Set(calls.map((call) => call.firm)).size,
      minAnalystCalls: 1,
      minInstitutionCalls: 1
    },
    insight: calls.length
      ? `${stock.ticker} has ${calls.length} scored seed call${calls.length === 1 ? "" : "s"} in the public static demo. The local database build can expand this with collected observations and richer model output.`
      : `${stock.ticker} is in the top-100 universe, but the public static demo does not include scored calls for it yet.`,
    bestAnalysts,
    worstAnalysts,
    bestInstitutions,
    worstInstitutions
  };
}

function buildAccuracyRows(
  calls: AnalystCall[],
  keyFor: (call: AnalystCall) => string,
  nameFor: (call: AnalystCall) => string,
  institutionFor: (call: AnalystCall) => string
): StaticAccuracyRow[] {
  const groups = groupCalls(calls, keyFor);
  return Array.from(groups.values()).map((rows, index) => {
    const hits = rows.filter((call) => call.targetHitWithin12mo).length;
    const misses = rows.length - hits;
    return {
      rank: index + 1,
      name: nameFor(rows[0]),
      institution: institutionFor(rows[0]),
      scoredCalls: rows.length,
      hits,
      misses,
      hitRate: hits / rows.length,
      missRate: misses / rows.length,
      avgAbsTargetErrorPct: average(rows.map((call) => Math.abs(call.targetErrorPct ?? 0))),
      avgForwardReturnPct: average(rows.map((call) => call.returnPct ?? 0)),
      avgTargetUpsidePct: average(rows.map((call) => targetUpside(call))),
      bullishMisses: rows.filter((call) => call.tone === "bullish" && !call.targetHitWithin12mo).length,
      bearishMisses: rows.filter((call) => call.tone === "bearish" && !call.targetHitWithin12mo).length
    };
  });
}

function buildStockRows(calls: AnalystCall[], keyFor: (call: AnalystCall) => string, nameFor: (call: AnalystCall) => string, institutionFor: (call: AnalystCall) => string) {
  return buildAccuracyRows(calls, keyFor, nameFor, institutionFor).map((row) => ({
    ...row,
    bestCall: undefined,
    worstCall: undefined
  }));
}

function groupCalls(calls: AnalystCall[], keyFor: (call: AnalystCall) => string) {
  const groups = new Map<string, AnalystCall[]>();
  for (const call of calls) {
    const key = keyFor(call);
    groups.set(key, [...(groups.get(key) ?? []), call]);
  }
  return groups;
}

function targetUpside(call: AnalystCall) {
  const price = call.callDatePrice ?? getPriceOnOrAfter(generatePriceHistory(call.ticker), call.callDate)?.close ?? 1;
  return (((call.priceTarget ?? price) - price) / Math.max(Math.abs(price), 1)) * 100;
}

function average(values: number[]) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
}
