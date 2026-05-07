import { stockUniverse } from "@/lib/data/stocks";

const tickers = new Set(stockUniverse.map((stock) => stock.ticker));
const aliases = stockUniverse.flatMap((stock) => stock.aliases ?? []);

if (stockUniverse.length !== 100) {
  throw new Error(`Expected 100 stocks, found ${stockUniverse.length}`);
}

if (tickers.size !== stockUniverse.length) {
  throw new Error("Duplicate ticker found in stock universe");
}

if (!aliases.includes("GOOGL")) {
  throw new Error("Expected GOOGL alias for GOOG");
}

console.log(`Seed check passed: ${stockUniverse.length} stocks, ${aliases.length} aliases.`);
