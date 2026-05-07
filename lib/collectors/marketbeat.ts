import * as cheerio from "cheerio";
import type { AnalystCollector, CollectedCall, CollectorResult } from "./types";
import { stockUniverse } from "@/lib/data/stocks";

export const marketBeatCollector: AnalystCollector = {
  sourceName: "MarketBeat",

  buildUrl(ticker: string) {
    return buildMarketBeatUrls(ticker)[0];
  },

  async collect(ticker: string): Promise<CollectorResult> {
    const warnings: string[] = [];

    for (const sourceUrl of buildMarketBeatUrls(ticker)) {
      const response = await fetch(sourceUrl, {
        headers: { "user-agent": "Mozilla/5.0 investmentbanksareajoke research dashboard" }
      });

      if (!response.ok) {
        warnings.push(`HTTP ${response.status} from ${sourceUrl}`);
        continue;
      }

      const result = parseMarketBeatForecast(ticker, sourceUrl, await response.text());
      if (result.rows.length > 0) return result;
      warnings.push(...result.warnings);
    }

    return {
      sourceName: this.sourceName,
      ticker,
      sourceUrl: this.buildUrl(ticker),
      collectedAt: new Date().toISOString(),
      rows: [],
      warnings: warnings.length ? warnings : ["No MarketBeat rows parsed from candidate pages."]
    };
  }
};

export function parseMarketBeatForecast(ticker: string, sourceUrl: string, html: string): CollectorResult {
  const $ = cheerio.load(html);
  const rows: CollectedCall[] = [];

  $("table tbody tr").each((_, row) => {
    const cells = $(row)
      .find("td")
      .map((__, cell) => $(cell).text().replace(/\s+/g, " ").trim())
      .get();

    if (cells.length < 6) return;
    const rowText = cells.join(" | ");
    if (/consensus price target/i.test(rowText)) return;
    if (!/\$\s?\d/.test(cells[5])) return;

    const targets = extractTargets(cells[5]);
    if (!targets.priceTarget) return;

    rows.push({
      ticker,
      callDate: normalizeMarketBeatDate(cells[0]),
      analyst: cleanMarketBeatCell(cells[2]) || undefined,
      firm: cleanMarketBeatCell(cells[1]) || undefined,
      action: cleanMarketBeatCell(cells[3]) || undefined,
      rating: cleanMarketBeatCell(cells[4]) || undefined,
      priorPriceTarget: targets.priorPriceTarget,
      priceTarget: targets.priceTarget,
      sourceName: "MarketBeat",
      sourceUrl,
      rawText: rowText,
      confidence: 0.65
    });
  });

  return {
    sourceName: "MarketBeat",
    ticker,
    sourceUrl,
    collectedAt: new Date().toISOString(),
    rows,
    warnings: rows.length ? [] : ["No rows parsed from visible MarketBeat table."]
  };
}

function buildMarketBeatUrls(ticker: string): string[] {
  const normalizedTicker = ticker.toUpperCase();
  const stock = stockUniverse.find((item) => item.ticker === normalizedTicker);
  const primaryExchange = stock?.exchange ? toMarketBeatExchange(stock.exchange) : undefined;
  const exchanges = [primaryExchange, "NASDAQ", "NYSE", "NYSEARCA", "OTCMKTS"].filter((item): item is string => Boolean(item));
  return Array.from(new Set(exchanges)).map((exchange) => `https://www.marketbeat.com/stocks/${exchange}/${normalizedTicker}/forecast/`);
}

function toMarketBeatExchange(exchange: string): string | undefined {
  if (exchange === "OTC") return "OTCMKTS";
  if (exchange === "NYSE" || exchange === "NASDAQ" || exchange === "NYSEARCA") return exchange;
  return undefined;
}

function cleanMarketBeatCell(value: string): string {
  return value
    .replace(/Subscribe to MarketBeat All Access for the (firm's|analyst's) recommendation accuracy rating/gi, "")
    .replace(/\d+\s+of\s+5\s+stars/gi, "")
    .replace(/Not Rated/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

function extractTargets(value: string): { priorPriceTarget?: number; priceTarget?: number } {
  const targets = Array.from(value.matchAll(/\$?\s?(\d+(?:\.\d+)?)/g)).map((match) => Number(match[1]));
  if (targets.length >= 2) return { priorPriceTarget: targets[0], priceTarget: targets[1] };
  if (targets.length === 1) return { priceTarget: targets[0] };
  return {};
}

function normalizeMarketBeatDate(value: string): string {
  const match = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!match) return new Date().toISOString().slice(0, 10);
  return new Date(Date.UTC(Number(match[3]), Number(match[1]) - 1, Number(match[2]))).toISOString().slice(0, 10);
}
