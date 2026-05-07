import type { PricePoint } from "@/lib/data/types";

type YahooChartResponse = {
  chart?: {
    result?: Array<{
      meta?: {
        currency?: string;
        symbol?: string;
        regularMarketPrice?: number;
      };
      timestamp?: number[];
      indicators?: {
        quote?: Array<{ close?: Array<number | null> }>;
        adjclose?: Array<{ adjclose?: Array<number | null> }>;
      };
    }>;
  };
};

export async function fetchYahooDailyPrices(ticker: string): Promise<PricePoint[]> {
  const sourceSymbol = toYahooSymbol(ticker);
  const period1 = 0;
  const period2 = Math.floor((Date.now() + 24 * 60 * 60 * 1000) / 1000);
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sourceSymbol)}?period1=${period1}&period2=${period2}&interval=1d`;

  const response = await fetch(url, {
    headers: { "user-agent": "Mozilla/5.0 investmentbanksareajoke local research dashboard" }
  });

  if (!response.ok) return [];

  const payload = (await response.json()) as YahooChartResponse;
  const result = payload.chart?.result?.[0];
  const currency = result?.meta?.currency ?? "USD";
  const timestamps = result?.timestamp ?? [];
  const adjusted = result?.indicators?.adjclose?.[0]?.adjclose;
  const close = result?.indicators?.quote?.[0]?.close ?? [];
  const values = adjusted?.length ? adjusted : close;

  const points: Array<PricePoint | null> = timestamps.map((timestamp, index) => {
      const price = values[index];
      if (price === null || price === undefined || Number.isNaN(price)) return null;
      return {
        date: new Date(timestamp * 1000).toISOString().slice(0, 10),
        close: Number(price.toFixed(4)),
        currency,
        sourceSymbol: result?.meta?.symbol ?? sourceSymbol
      };
    });

  return points.filter((point): point is PricePoint => point !== null);
}

export async function fetchYahooLatestQuote(ticker: string) {
  const sourceSymbol = toYahooSymbol(ticker);
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sourceSymbol)}?range=5d&interval=1d`;
  const response = await fetch(url, {
    headers: { "user-agent": "Mozilla/5.0 investmentbanksareajoke local research dashboard" }
  });

  if (!response.ok) return null;

  const payload = (await response.json()) as YahooChartResponse;
  const result = payload.chart?.result?.[0];
  const timestamps = result?.timestamp ?? [];
  const adjusted = result?.indicators?.adjclose?.[0]?.adjclose;
  const close = result?.indicators?.quote?.[0]?.close ?? [];
  const values = adjusted?.length ? adjusted : close;

  for (let index = timestamps.length - 1; index >= 0; index -= 1) {
    const price = values[index];
    if (price === null || price === undefined || Number.isNaN(price)) continue;
    return {
      ticker,
      sourceSymbol: result?.meta?.symbol ?? sourceSymbol,
      currency: result?.meta?.currency ?? "USD",
      date: new Date(timestamps[index] * 1000).toISOString().slice(0, 10),
      close: Number(price.toFixed(4)),
      regularMarketPrice: result?.meta?.regularMarketPrice
    };
  }

  return null;
}

function toYahooSymbol(ticker: string) {
  return ticker.toUpperCase();
}
