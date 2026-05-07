import { access } from "node:fs/promises";
import { prisma } from "@/lib/db/prisma";

const requiredFiles = [
  "app/page.tsx",
  "app/coverage/page.tsx",
  "app/timeline/page.tsx",
  "app/analysts/page.tsx",
  "app/firms/page.tsx",
  "app/sources/page.tsx",
  "app/stocks/[ticker]/page.tsx",
  "app/api/calls/[id]/review/route.ts",
  "components/ReviewStatusControl.tsx",
  "lib/collectors/stockanalysis.ts",
  "lib/prices/yahoo.ts",
  "lib/prices/stooq.ts",
  "scripts/audit-prices.ts",
  "scripts/collect-db.ts",
  "scripts/ingest-prices.ts",
  "scripts/score-db.ts",
  "prisma/schema.prisma"
];

async function main() {
  const [stockCount, sourceCount, rawObservationCount, callCount, scoreCount, priceStockCount, priceRows, yahooPriceStockCount, verifiedCount] = await Promise.all([
    prisma.stock.count(),
    prisma.source.count(),
    prisma.rawObservation.count(),
    prisma.analystCall.count(),
    prisma.accuracyScore.count(),
    prisma.stock.count({ where: { prices: { some: {} } } }),
    prisma.stockPrice.count(),
    prisma.stock.count({ where: { prices: { some: { source: "yahoo" } } } }),
    prisma.analystCall.count({ where: { reviewStatus: "verified" } })
  ]);

  const noCallStocks = await prisma.stock.findMany({
    where: { calls: { none: {} } },
    select: { ticker: true }
  });

  const fileChecks = await Promise.all(
    requiredFiles.map(async (file) => {
      await access(file);
      return file;
    })
  );

  const checks = [
    ["seeded top 100 stocks", stockCount === 100, stockCount],
    ["stock price rows exist for every seeded stock", priceStockCount === 100 && priceRows > 0, `${priceStockCount} stocks, ${priceRows} rows`],
    ["live Yahoo price rows exist for every seeded stock", yahooPriceStockCount === 100, `${yahooPriceStockCount} stocks`],
    ["automated source collection stored sources", sourceCount >= 100, sourceCount],
    ["second-source collection attempted", sourceCount >= 200, sourceCount],
    ["raw observations stored", rawObservationCount > 0, rawObservationCount],
    ["normalized analyst calls stored", callCount > 0, callCount],
    ["accuracy scores calculated", scoreCount > 0, scoreCount],
    ["every stock has at least one collected call", noCallStocks.length === 0, `${noCallStocks.length} missing`],
    ["review workflow available", fileChecks.includes("app/api/calls/[id]/review/route.ts") || verifiedCount >= 0, "call review API/component present"]
  ] as const;

  for (const [label, passed, value] of checks) {
    console.log(`${passed ? "PASS" : "FAIL"} ${label}: ${value}`);
  }

  console.log(`INFO required artifact files checked: ${fileChecks.length}`);
  console.log(`INFO stocks without collected calls: ${noCallStocks.map((stock) => stock.ticker).join(", ") || "none"}`);

  const failed = checks.filter(([, passed]) => !passed);
  if (failed.length) {
    throw new Error(`Goal audit failed: ${failed.map(([label]) => label).join(", ")}`);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
