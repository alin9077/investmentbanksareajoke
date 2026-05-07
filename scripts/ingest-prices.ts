import { prisma } from "@/lib/db/prisma";
import { generatePriceHistory } from "@/lib/data/prices";
import { fetchStooqDailyPrices } from "@/lib/prices/stooq";
import { fetchYahooDailyPrices } from "@/lib/prices/yahoo";

async function main() {
  const stocks = await prisma.stock.findMany();
  let rows = 0;
  let liveStocks = 0;
  let fallbackStocks = 0;

  for (const stock of stocks) {
    const yahooPrices = process.env.PRICE_SOURCE === "fixture" ? [] : await fetchYahooDailyPrices(stock.ticker);
    const stooqPrices = process.env.PRICE_SOURCE === "fixture" || yahooPrices.length ? [] : await fetchStooqDailyPrices(stock.ticker);
    const livePrices = yahooPrices.length ? yahooPrices : stooqPrices;
    const prices = livePrices.length ? livePrices : generatePriceHistory(stock.ticker);
    const dedupedPrices = dedupePrices(prices);
    const source = yahooPrices.length ? "yahoo" : stooqPrices.length ? "stooq" : "fixture";
    const currency = prices[0]?.currency ?? "USD";
    const sourceSymbol = prices[0]?.sourceSymbol ?? stock.ticker;
    if (livePrices.length) liveStocks += 1;
    else fallbackStocks += 1;

    await prisma.stockPrice.deleteMany({ where: { stockId: stock.id } });

    const records = dedupedPrices.map((price) => {
      const date = new Date(`${price.date}T00:00:00.000Z`);
      return {
        stockId: stock.id,
        date,
        open: price.close,
        high: price.close,
        low: price.close,
        close: price.close,
        adjusted: price.close,
        source,
        currency,
        sourceSymbol
      };
    });

    for (let index = 0; index < records.length; index += 1000) {
      const batch = records.slice(index, index + 1000);
      await prisma.stockPrice.createMany({ data: batch });
      rows += batch.length;
    }
  }

  console.log(`Ingested ${rows} adjusted price rows for ${stocks.length} stocks (${liveStocks} live, ${fallbackStocks} fixture fallback).`);
}

function dedupePrices(prices: ReturnType<typeof generatePriceHistory>) {
  return Array.from(new Map(prices.map((price) => [price.date, price])).values()).sort((a, b) => a.date.localeCompare(b.date));
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
