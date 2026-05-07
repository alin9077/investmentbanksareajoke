import { prisma } from "@/lib/db/prisma";
import { stockUniverse } from "@/lib/data/stocks";

async function main() {
  for (const stock of stockUniverse) {
    await prisma.stock.upsert({
      where: { ticker: stock.ticker },
      update: {
        name: stock.name,
        exchange: stock.exchange,
        aliases: (stock.aliases ?? []).join(",")
      },
      create: {
        ticker: stock.ticker,
        name: stock.name,
        exchange: stock.exchange,
        aliases: (stock.aliases ?? []).join(",")
      }
    });
  }

  console.log(`Seeded ${stockUniverse.length} stocks.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
