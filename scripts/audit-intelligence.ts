import { access } from "node:fs/promises";
import { answerLocalQuery, buildHallOfFameItems } from "@/lib/intelligence/local-model";

const requiredFiles = [
  "app/intelligence/page.tsx",
  "app/api/intelligence/query/route.ts",
  "components/LocalQueryConsole.tsx",
  "components/InsightCard.tsx",
  "lib/intelligence/local-model.ts"
];

const requiredQueries = [
  "who has been the most right",
  "who has been the most wrong",
  "worst investment bank of all time",
  "worst analysts hall of shame",
  "best analyst on AI stocks",
  "worst Magnificent 7 calls"
];

async function main() {
  await Promise.all(requiredFiles.map((file) => access(file)));
  const items = await buildHallOfFameItems();
  const failures: string[] = [];

  if (items.length < 30) failures.push(`expected at least 30 Hall of Fame items, found ${items.length}`);
  if (!items.some((item) => item.title === "Most right analyst")) failures.push("missing Most right analyst item");
  if (!items.some((item) => item.title === "Most wrong analyst")) failures.push("missing Most wrong analyst item");
  if (!items.some((item) => item.title === "Worst investment bank of all time")) failures.push("missing worst bank item");

  for (const item of items) {
    if (!item.answer || !item.rows.length) failures.push(`empty answer or rows for ${item.rank}: ${item.title}`);
  }

  for (const query of requiredQueries) {
    const result = await answerLocalQuery(query);
    if (!result.items.length) failures.push(`query returned no items: ${query}`);
    console.log(`PASS query "${query}" -> ${result.items[0]?.title ?? "none"}`);
  }

  console.log(`INFO Hall of Fame items: ${items.length}`);
  console.log(`INFO required files checked: ${requiredFiles.length}`);

  if (failures.length) {
    throw new Error(`Intelligence audit failed:\n${failures.join("\n")}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
