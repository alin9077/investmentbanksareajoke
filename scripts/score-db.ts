import { prisma } from "@/lib/db/prisma";

async function main() {
  const calls = await prisma.analystCall.findMany({
    select: {
      id: true,
      stockId: true,
      callDate: true,
      priceTarget: true,
      tone: true
    }
  });
  const stockIds = Array.from(new Set(calls.map((call) => call.stockId)));
  const prices = await prisma.stockPrice.findMany({
    where: { stockId: { in: stockIds } },
    select: {
      stockId: true,
      date: true,
      adjusted: true
    },
    orderBy: [{ stockId: "asc" }, { date: "asc" }]
  });
  const pricesByStock = new Map<string, typeof prices>();
  for (const price of prices) {
    const stockPrices = pricesByStock.get(price.stockId) ?? [];
    stockPrices.push(price);
    pricesByStock.set(price.stockId, stockPrices);
  }

  let scored = 0;
  for (const call of calls) {
    if (!call.priceTarget) continue;
    const futurePrices = (pricesByStock.get(call.stockId) ?? []).filter((price) => price.date >= call.callDate);
    const callDatePrice = futurePrices[0]?.adjusted;
    if (!callDatePrice) continue;

    const end = new Date(call.callDate);
    end.setUTCFullYear(end.getUTCFullYear() + 1);
    const window = futurePrices.filter((price) => price.date <= end);
    if (!window.length) continue;

    const adjusted = window.map((price) => price.adjusted);
    const maxPrice12mo = Math.max(...adjusted);
    const minPrice12mo = Math.min(...adjusted);
    const endingPrice12mo = window[window.length - 1].adjusted;
    const targetHitWithin12mo =
      call.tone === "bullish" ? maxPrice12mo >= call.priceTarget : call.tone === "bearish" ? minPrice12mo <= call.priceTarget : null;

    await prisma.accuracyScore.upsert({
      where: { callId: call.id },
      update: {
        callDatePrice,
        targetHitWithin12mo,
        maxPrice12mo,
        minPrice12mo,
        endingPrice12mo,
        targetErrorPct: ((endingPrice12mo - call.priceTarget) / call.priceTarget) * 100,
        returnPct: ((endingPrice12mo - callDatePrice) / callDatePrice) * 100,
        calculatedAt: new Date()
      },
      create: {
        callId: call.id,
        callDatePrice,
        targetHitWithin12mo,
        maxPrice12mo,
        minPrice12mo,
        endingPrice12mo,
        targetErrorPct: ((endingPrice12mo - call.priceTarget) / call.priceTarget) * 100,
        returnPct: ((endingPrice12mo - callDatePrice) / callDatePrice) * 100
      }
    });
    scored += 1;
  }

  console.log(`Calculated accuracy scores for ${scored} analyst calls.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
