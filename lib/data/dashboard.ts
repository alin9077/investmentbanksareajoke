import { analystCalls } from "./analyst-calls";
import { generatePriceHistory } from "./prices";
import { stockUniverse } from "./stocks";
import { scoreAnalystCall } from "@/lib/scoring/accuracy";

export function getDashboardStats() {
  const scored = analystCalls.map((call) => scoreAnalystCall(call, generatePriceHistory(call.ticker)));
  const scoredHits = scored.filter((score) => score.targetHitWithin12mo !== null);
  const verified = analystCalls.filter((call) => call.reviewStatus === "verified").length;

  return {
    stockCount: stockUniverse.length,
    callCount: analystCalls.length,
    verifiedCallCount: verified,
    sourceCount: sourceCandidates.length,
    hitRate: scoredHits.length
      ? Math.round((scoredHits.filter((score) => score.targetHitWithin12mo).length / scoredHits.length) * 100)
      : 0
  };
}

export const sourceCandidates = [
  {
    name: "AnalystCentral",
    type: "free-public",
    status: "needs-review",
    coverage: "Bulk CSV candidate for ratings and targets.",
    notes: "First source to inspect for downloadable format, field quality, and terms.",
    url: "https://analystcentral.com/about-us/"
  },
  {
    name: "StockAnalysis",
    type: "free-public",
    status: "ready",
    coverage: "Public ticker ratings pages.",
    notes: "Primary scraper target for pilot tickers.",
    url: "https://stockanalysis.com/stocks/aapl/ratings/"
  },
  {
    name: "MarketBeat",
    type: "free-public",
    status: "ready",
    coverage: "Public forecast and analyst pages.",
    notes: "Secondary scraper target with visible rows only.",
    url: "https://www.marketbeat.com/stocks/NASDAQ/AAPL/forecast/"
  },
  {
    name: "Benzinga",
    type: "free-public",
    status: "ready",
    coverage: "Public calendar ratings proxy with analyst, firm, rating, and price target changes.",
    notes: "Structured collector requests up to 15 years and date-slices capped responses.",
    url: "https://www.benzinga.com/quote/AAPL/analyst-ratings"
  },
  {
    name: "Yahoo Finance",
    type: "free-public",
    status: "ready",
    coverage: "QuoteSummary upgrade/downgrade history with firm, rating, action, and target changes.",
    notes: "Uses Yahoo crumb/cookie flow; adds older rows for several large-cap tickers.",
    url: "https://finance.yahoo.com/quote/AAPL/analysis/"
  },
  {
    name: "FMP Price Target API",
    type: "low-cost-api",
    status: "optional",
    coverage: "Price target endpoints by ticker.",
    notes: "Fallback if free sources are sparse or unstable.",
    url: "https://site.financialmodelingprep.com/developer/docs/price-target-api"
  },
  {
    name: "Polygon/Benzinga API",
    type: "paid-api",
    status: "optional",
    coverage: "Structured analyst ratings and insights packages.",
    notes: "Reserve for production-quality feed if low-cost collection is insufficient.",
    url: "https://www.polygon.io/partners/benzinga"
  }
] as const;
