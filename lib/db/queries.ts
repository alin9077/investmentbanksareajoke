import type { AnalystCall, ReviewStatus } from "@/lib/data/types";
import { prisma } from "./prisma";

type DbCall = Awaited<ReturnType<typeof getDbCalls>>[number];

export async function getDbStocks() {
  return prisma.stock.findMany({ orderBy: { ticker: "asc" } });
}

export async function getDbStock(ticker: string) {
  return prisma.stock.findFirst({
    where: {
      OR: [{ ticker }, { aliases: { contains: ticker } }]
    }
  });
}

export async function getDbCalls(ticker?: string) {
  return prisma.analystCall.findMany({
    where: ticker ? { stock: { ticker } } : undefined,
    select: {
      id: true,
      callDate: true,
      action: true,
      rating: true,
      priorRating: true,
      tone: true,
      priceTarget: true,
      priorPriceTarget: true,
      sourceUrl: true,
      reviewStatus: true,
      stock: { select: { ticker: true, name: true } },
      analyst: { select: { name: true } },
      firm: { select: { name: true } },
      score: true,
      rawObservation: {
        select: {
          source: { select: { publisher: true, kind: true } }
        }
      }
    },
    orderBy: { callDate: "desc" }
  });
}

export async function getDbPrices(ticker: string) {
  return prisma.stockPrice.findMany({
    where: { stock: { ticker } },
    orderBy: { date: "asc" }
  });
}

export async function getDbSources() {
  return prisma.source.findMany({
    include: { _count: { select: { observations: true, snippets: true } } },
    orderBy: { collectedAt: "desc" }
  });
}

export async function getCoverageRows() {
  const stocks = await prisma.stock.findMany({
    include: {
      calls: {
        select: {
          id: true,
          callDate: true,
          priceTarget: true,
          rating: true,
          sourceUrl: true,
          analyst: { select: { id: true } },
          firm: { select: { id: true } },
          score: true,
          rawObservation: {
            select: {
              source: { select: { publisher: true, kind: true } }
            }
          }
        }
      },
      prices: {
        select: { source: true }
      }
    },
    orderBy: { ticker: "asc" }
  });

  return stocks.map((stock) => {
    const sourceNames = new Set(stock.calls.map((call) => call.rawObservation?.source.publisher ?? call.rawObservation?.source.kind).filter(Boolean));
    const missingFieldCount = stock.calls.filter(
      (call) => !call.analyst || !call.firm || !call.priceTarget || !call.rating || !call.sourceUrl
    ).length;
    const scoredCount = stock.calls.filter((call) => call.score).length;
    const latestCallDate = stock.calls.reduce<string | null>((latest, call) => {
      const date = call.callDate.toISOString().slice(0, 10);
      return !latest || date > latest ? date : latest;
    }, null);
    const priceSources = new Set(stock.prices.map((price) => price.source));
    const readiness = stock.calls.length === 0 ? "missing" : sourceNames.size < 2 || missingFieldCount > 0 ? "weak" : "ready";

    return {
      ticker: stock.ticker,
      name: stock.name,
      exchange: stock.exchange ?? "n/a",
      callCount: stock.calls.length,
      sourceCount: sourceNames.size,
      sources: Array.from(sourceNames).join(", ") || "none",
      scoredCount,
      missingFieldCount,
      latestCallDate,
      priceRows: stock.prices.length,
      priceSources: Array.from(priceSources).join(", ") || "none",
      readiness
    };
  });
}

export async function getDbStats() {
  const [stockCount, callCount, verifiedCallCount, sourceCount, scored] = await Promise.all([
    prisma.stock.count(),
    prisma.analystCall.count(),
    prisma.analystCall.count({ where: { reviewStatus: "verified" } }),
    prisma.source.count(),
    prisma.accuracyScore.findMany({ where: { targetHitWithin12mo: { not: null } } })
  ]);

  return {
    stockCount,
    callCount,
    verifiedCallCount,
    sourceCount,
    hitRate: scored.length ? Math.round((scored.filter((score) => score.targetHitWithin12mo).length / scored.length) * 100) : 0
  };
}

export function mapDbCall(call: DbCall): AnalystCall {
  return {
    id: call.id,
    ticker: call.stock.ticker,
    company: call.stock.name,
    callDate: call.callDate.toISOString().slice(0, 10),
    analyst: call.analyst?.name ?? "Unknown analyst",
    firm: call.firm?.name ?? "Unknown firm",
    action: call.action ?? "Unknown action",
    rating: call.rating ?? "Unknown rating",
    priorRating: call.priorRating ?? undefined,
    tone: call.tone as AnalystCall["tone"],
    priceTarget: call.priceTarget ?? undefined,
    priorPriceTarget: call.priorPriceTarget ?? undefined,
    callDatePrice: call.score?.callDatePrice ?? undefined,
    targetHitWithin12mo: call.score?.targetHitWithin12mo ?? undefined,
    targetErrorPct: call.score?.targetErrorPct ?? undefined,
    returnPct: call.score?.returnPct ?? undefined,
    sourceName: call.rawObservation?.source.publisher ?? call.rawObservation?.source.kind ?? "Stored source",
    sourceUrl: call.sourceUrl,
    reviewStatus: call.reviewStatus as ReviewStatus,
    rationale: undefined
  };
}

export function mapDbPrice(price: Awaited<ReturnType<typeof getDbPrices>>[number]) {
  return {
    date: price.date.toISOString().slice(0, 10),
    close: price.adjusted,
    currency: price.currency,
    sourceSymbol: price.sourceSymbol ?? undefined
  };
}
