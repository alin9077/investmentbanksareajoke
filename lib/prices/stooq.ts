import type { PricePoint } from "@/lib/data/types";

export async function fetchStooqDailyPrices(ticker: string): Promise<PricePoint[]> {
  const apiKey = process.env.STOOQ_API_KEY;
  if (!apiKey) return [];

  const symbol = toStooqSymbol(ticker);
  if (!symbol) return [];

  const url = `https://stooq.com/q/d/l/?s=${encodeURIComponent(symbol)}&i=d&apikey=${encodeURIComponent(apiKey)}`;
  const response = await fetch(url, {
    headers: { "user-agent": "investmentbanksareajoke local research dashboard" }
  });

  if (!response.ok) return [];

  const csv = await response.text();
  const rows = csv.trim().split(/\r?\n/).slice(1);

  return rows
    .map((row) => {
      const [date, , , , close] = row.split(",");
      const parsedClose = Number(close);
      if (!date || Number.isNaN(parsedClose)) return null;
      return { date, close: parsedClose };
    })
    .filter((row): row is PricePoint => row !== null);
}

function toStooqSymbol(ticker: string): string | null {
  if (ticker.includes(".")) return null;
  if (ticker === "TCEHY") return null;
  return `${ticker.toLowerCase()}.us`;
}
