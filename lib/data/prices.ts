import type { PricePoint } from "./types";

const anchors: Record<string, number> = {
  AAPL: 185,
  NVDA: 760,
  MSFT: 405,
  TSLA: 195,
  META: 465
};

export function generatePriceHistory(ticker: string): PricePoint[] {
  const base = anchors[ticker] ?? 100;
  const end = new Date();
  const start = new Date(Date.UTC(end.getUTCFullYear() - 15, end.getUTCMonth(), end.getUTCDate()));
  const points: PricePoint[] = [];

  for (let index = 0; ; index += 1) {
    const date = new Date(start);
    date.setUTCDate(start.getUTCDate() + index);
    if (date > end) break;

    const weekday = date.getUTCDay();
    if (weekday === 0 || weekday === 6) continue;

    const trend = index * 0.18;
    const wave = Math.sin(index / 13) * 10 + Math.cos(index / 29) * 6;
    const close = Math.max(8, base + trend + wave);
    points.push({ date: date.toISOString().slice(0, 10), close: Number(close.toFixed(2)) });
  }

  return points;
}

export function getPriceOnOrAfter(points: PricePoint[], date: string): PricePoint | undefined {
  return points.find((point) => point.date >= date);
}
