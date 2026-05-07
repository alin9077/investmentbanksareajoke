import { collectors } from "@/lib/collectors";
import { pilotTickers } from "@/lib/data/stocks";

const ticker = process.argv[2]?.toUpperCase() ?? pilotTickers[0];
const collectorName = process.argv[3]?.toLowerCase();
const collector = collectorName
  ? collectors.find((item) => item.sourceName.toLowerCase() === collectorName)
  : collectors[0];

if (!collector) {
  throw new Error(`Collector not found: ${collectorName}`);
}

const selectedCollector = collector;

async function main() {
  const result = await selectedCollector.collect(ticker);
  console.log(JSON.stringify(result, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
