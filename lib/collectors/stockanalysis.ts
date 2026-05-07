import * as cheerio from "cheerio";
import type { AnalystCollector, CollectedCall, CollectorResult } from "./types";

const parserVersion = "stockanalysis-ratings-v1";

export const stockAnalysisCollector: AnalystCollector = {
  sourceName: "StockAnalysis",

  buildUrl(ticker: string) {
    return `https://stockanalysis.com/stocks/${ticker.toLowerCase()}/ratings/`;
  },

  async collect(ticker: string): Promise<CollectorResult> {
    const sourceUrl = this.buildUrl(ticker);
    const response = await fetch(sourceUrl, {
      headers: { "user-agent": "investmentbanksareajoke research dashboard contact: local-dev" }
    });

    if (!response.ok) {
      return emptyResult(this.sourceName, ticker, sourceUrl, [`HTTP ${response.status} from ${sourceUrl}`]);
    }

    const html = await response.text();
    return parseStockAnalysisRatings(ticker, sourceUrl, html);
  }
};

export function parseStockAnalysisRatings(ticker: string, sourceUrl: string, html: string): CollectorResult {
  const $ = cheerio.load(html);
  const rows: CollectedCall[] = [];
  const warnings: string[] = [];

  $("table tbody tr").each((_, row) => {
    const cells = $(row)
      .find("td")
      .map((__, cell) => $(cell).text().replace(/\s+/g, " ").trim())
      .get();

    if (cells.length < 4) return;

    const joined = cells.join(" | ");
    const firm = cells[1];
    const targetText = cells.find((cell) => /\$\s?\d/.test(cell)) ?? "";
    const targets = extractTargets(targetText);
    const date = cells.find((cell) => /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2},\s+\d{4}\b/.test(cell)) ?? "";

    rows.push({
      ticker,
      callDate: normalizeDate(date),
      analyst: stripFirmSuffix(cells[0], firm),
      firm,
      action: cells[4],
      rating: cells[3],
      priorPriceTarget: targets.priorPriceTarget,
      priceTarget: targets.priceTarget,
      sourceName: "StockAnalysis",
      sourceUrl,
      rawText: `${parserVersion}: ${joined}`,
      confidence: 0.55
    });
  });

  if (rows.length === 0) warnings.push("No analyst rows parsed; source markup may have changed or data may be unavailable.");

  return {
    sourceName: "StockAnalysis",
    ticker,
    sourceUrl,
    collectedAt: new Date().toISOString(),
    rows,
    warnings
  };
}

function stripFirmSuffix(value: string, firm: string): string {
  const escaped = firm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return value.replace(new RegExp(`\\s+${escaped}$`), "").trim() || value;
}

function extractTargets(value: string): { priorPriceTarget?: number; priceTarget?: number } {
  const targets = Array.from(value.matchAll(/\$?\s?(\d+(?:\.\d+)?)/g)).map((match) => Number(match[1]));
  if (targets.length >= 2) return { priorPriceTarget: targets[0], priceTarget: targets[1] };
  if (targets.length === 1) return { priceTarget: targets[0] };
  return {};
}

function normalizeDate(value: string): string {
  const match = value.match(/\b([A-Za-z]+)\s+(\d{1,2}),\s+(\d{4})\b/);
  if (!match) return new Date().toISOString().slice(0, 10);
  const month = monthIndex(match[1]);
  if (month === -1) return new Date().toISOString().slice(0, 10);
  return new Date(Date.UTC(Number(match[3]), month, Number(match[2]))).toISOString().slice(0, 10);
}

function monthIndex(month: string): number {
  return ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].findIndex((item) =>
    month.toLowerCase().startsWith(item)
  );
}

function emptyResult(sourceName: string, ticker: string, sourceUrl: string, warnings: string[]): CollectorResult {
  return { sourceName, ticker, sourceUrl, collectedAt: new Date().toISOString(), rows: [], warnings };
}
