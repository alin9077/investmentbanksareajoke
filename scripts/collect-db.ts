import { collectors, getCollector } from "@/lib/collectors";
import type { CollectedCall } from "@/lib/collectors/types";
import { inferTone } from "@/lib/data/normalization";
import { pilotTickers, stockUniverse } from "@/lib/data/stocks";
import { prisma } from "@/lib/db/prisma";

const selectedCollectorName = process.argv[2] ?? "StockAnalysis";
const scope = process.argv[3] ?? "pilot";
const enabledCollectors =
  selectedCollectorName.toLowerCase() === "all"
    ? collectors.filter((collector) => !/analystcentral/i.test(collector.sourceName))
    : [getCollector(selectedCollectorName) ?? collectors[0]];
const requestedTicker = stockUniverse.find((stock) => stock.ticker === scope.toUpperCase())?.ticker;
const tickers = scope === "all" ? stockUniverse.map((stock) => stock.ticker) : requestedTicker ? [requestedTicker] : pilotTickers;

async function main() {
  let rawCount = 0;
  let callCount = 0;

  for (const collector of enabledCollectors) {
    for (const ticker of tickers) {
      const stock = await prisma.stock.findUnique({ where: { ticker } });
      if (!stock) continue;

      const result = await collector.collect(ticker);
      const source = await prisma.source.upsert({
        where: { kind_url: { kind: sourceKind(collector.sourceName), url: result.sourceUrl } },
        update: {
          publisher: collector.sourceName,
          collectedAt: new Date(result.collectedAt),
          reviewStatus: result.warnings.length ? "draft" : "needs_quote_review"
        },
        create: {
          kind: sourceKind(collector.sourceName),
          url: result.sourceUrl,
          publisher: collector.sourceName,
          title: `${ticker} analyst ratings`,
          collectedAt: new Date(result.collectedAt),
          reviewStatus: result.warnings.length ? "draft" : "needs_quote_review"
        }
      });

      for (const row of result.rows) {
        const raw = await prisma.rawObservation.create({
          data: {
            sourceId: source.id,
            ticker,
            parserVersion: `${collector.sourceName.toLowerCase()}-v1`,
            confidence: row.confidence,
            rawPayload: sanitizeText(JSON.stringify(row)),
            reviewStatus: row.confidence >= 0.7 ? "needs_quote_review" : "draft"
          }
        });
        rawCount += 1;

        const call = await upsertAnalystCall(stock.id, raw.id, row);
        if (call) callCount += 1;
      }

      console.log(`${collector.sourceName} ${ticker}: ${result.rows.length} rows, ${result.warnings.length} warnings`);
    }
  }

  console.log(`Stored ${rawCount} raw observations and upserted ${callCount} analyst calls.`);
}

async function upsertAnalystCall(stockId: string, rawObservationId: string, row: CollectedCall) {
  const firmName = row.firm?.trim() || "Unknown firm";
  const analystName = row.analyst?.trim() || "Unknown analyst";
  const firm = await prisma.firm.upsert({
    where: { name: firmName },
    update: {},
    create: { name: firmName }
  });
  const hasNamedAnalyst = Boolean(row.analyst?.trim());

  if (!hasNamedAnalyst) {
    const existingByFirm = await prisma.analystCall.findFirst({
      where: {
        stockId,
        firmId: firm.id,
        callDate: new Date(`${row.callDate}T00:00:00.000Z`),
        rating: row.rating,
        action: row.action,
        priceTarget: row.priceTarget
      }
    });
    if (existingByFirm) return null;
  }

  const analyst = await prisma.analyst.upsert({
    where: { name_firmId: { name: analystName, firmId: firm.id } },
    update: {},
    create: { name: analystName, firmId: firm.id }
  });

  const callDate = new Date(`${row.callDate}T00:00:00.000Z`);
  const existing = await prisma.analystCall.findFirst({
    where: {
      stockId,
      analystId: analyst.id,
      firmId: firm.id,
      callDate,
      rating: row.rating,
      action: row.action,
      priceTarget: row.priceTarget
    }
  });

  const data = {
    stockId,
    analystId: analyst.id,
    firmId: firm.id,
    rawObservationId,
    callDate,
    action: row.action,
    rating: row.rating,
    priorRating: row.priorRating,
    tone: inferTone(row.rating),
    priceTarget: row.priceTarget,
    priorPriceTarget: row.priorPriceTarget,
    sourceUrl: row.sourceUrl,
    reviewStatus: row.confidence >= 0.7 ? "needs_quote_review" : "draft",
    notes: row.rawText ? sanitizeText(row.rawText) : undefined
  };

  if (existing) {
    return prisma.analystCall.update({ where: { id: existing.id }, data });
  }

  return prisma.analystCall.create({ data });
}

function sanitizeText(value: string) {
  return value.replace(/[^\x09\x0a\x0d\x20-\x7e]/g, " ").replace(/\s+/g, " ").trim();
}

function sourceKind(sourceName: string) {
  if (/stockanalysis/i.test(sourceName)) return "stockanalysis_page";
  if (/marketbeat/i.test(sourceName)) return "marketbeat_page";
  if (/benzinga/i.test(sourceName)) return "benzinga_calendar";
  if (/yahoo/i.test(sourceName)) return "yahoo_quote_summary";
  if (/analystcentral/i.test(sourceName)) return "analystcentral_csv";
  return "manual_entry";
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
