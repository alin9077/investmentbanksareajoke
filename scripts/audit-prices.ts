import { prisma } from "@/lib/db/prisma";
import { fetchYahooLatestQuote } from "@/lib/prices/yahoo";

const maxPctDiff = Number(process.env.PRICE_AUDIT_MAX_DIFF_PCT ?? 0.15);

async function main() {
  const stocks = await prisma.stock.findMany({ orderBy: { ticker: "asc" } });
  const failures: string[] = [];
  const warnings: string[] = [];

  for (const stock of stocks) {
    const stored = await prisma.stockPrice.findFirst({
      where: { stockId: stock.id },
      orderBy: { date: "desc" },
      select: { date: true, adjusted: true, currency: true, sourceSymbol: true, source: true }
    });
    const fresh = await fetchYahooLatestQuote(stock.ticker);

    if (!stored) {
      failures.push(`${stock.ticker}: no stored price`);
      continue;
    }

    if (!fresh) {
      failures.push(`${stock.ticker}: no fresh Yahoo quote`);
      continue;
    }

    const storedDate = stored.date.toISOString().slice(0, 10);
    const pctDiff = Math.abs(stored.adjusted - fresh.close) / Math.max(Math.abs(fresh.close), 1);
    const sameCurrency = stored.currency === fresh.currency;
    const sameDate = storedDate === fresh.date;

    if (pctDiff > maxPctDiff || !sameCurrency || !sameDate) {
      failures.push(
        `${stock.ticker}: stored ${stored.adjusted} ${stored.currency} ${storedDate} (${stored.sourceSymbol ?? stock.ticker}) vs fresh ${fresh.close} ${fresh.currency} ${fresh.date} (${fresh.sourceSymbol}), diff ${(pctDiff * 100).toFixed(2)}%`
      );
      continue;
    }

    if (stored.source !== "yahoo") {
      warnings.push(`${stock.ticker}: stored source is ${stored.source}`);
    }

    console.log(
      `PASS ${stock.ticker}: ${stored.adjusted} ${stored.currency} ${storedDate} (${stored.sourceSymbol ?? stock.ticker}), diff ${(pctDiff * 100).toFixed(3)}%`
    );
  }

  if (warnings.length) {
    console.log(`WARNINGS:\n${warnings.join("\n")}`);
  }

  if (failures.length) {
    console.error(`PRICE AUDIT FAILED (${failures.length}):\n${failures.join("\n")}`);
    process.exit(1);
  }

  console.log(`Price audit passed for ${stocks.length} stocks.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
