import { prisma } from "@/lib/db/prisma";
import { formatMoney } from "@/lib/data/format";

export type InsightRow = {
  label: string;
  sublabel: string;
  metric: string;
  detail: string;
  href?: string;
};

export type HallOfFameItem = {
  rank: number;
  title: string;
  question: string;
  category: string;
  answer: string;
  whyItMatters: string;
  confidence: string;
  rows: InsightRow[];
};

export type LocalQueryResult = {
  query: string;
  answer: string;
  modelTrace: string;
  items: HallOfFameItem[];
};

export type AccuracyLeaderboardRow = {
  rank: number;
  name: string;
  institution: string;
  scoredCalls: number;
  hits: number;
  misses: number;
  hitRate: number;
  missRate: number;
  avgAbsTargetErrorPct: number;
  avgForwardReturnPct: number;
  avgTargetUpsidePct: number;
  bullishMisses: number;
  bearishMisses: number;
};

export type AccuracyTables = {
  summary: {
    scoredCalls: number;
    universeStockCount: number;
    scoredStockCount: number;
    analystCount: number;
    institutionCount: number;
    minAnalystCalls: number;
    minInstitutionCalls: number;
  };
  unscoredStocks: Array<{ ticker: string; name: string }>;
  bestAnalysts: AccuracyLeaderboardRow[];
  worstAnalysts: AccuracyLeaderboardRow[];
  bestInstitutions: AccuracyLeaderboardRow[];
  worstInstitutions: AccuracyLeaderboardRow[];
  analystInstitutionPairs: AccuracyLeaderboardRow[];
};

type CallFact = {
  id: string;
  ticker: string;
  company: string;
  analyst: string;
  firm: string;
  sourceName: string;
  sourceUrl: string;
  stockExchange: string;
  targetCurrency: string;
  priceCurrency: string;
  callDate: string;
  rating: string;
  tone: string;
  priceTarget: number;
  callDatePrice: number;
  targetHitWithin12mo: boolean;
  targetErrorPct: number;
  returnPct: number;
  upsidePct: number;
};

type Aggregate = {
  key: string;
  label: string;
  sublabel: string;
  kind: "analyst" | "firm" | "stock" | "source";
  calls: number;
  hits: number;
  misses: number;
  hitRate: number;
  missRate: number;
  avgAbsError: number;
  avgReturn: number;
  avgUpside: number;
  bullishMisses: number;
  bearishMisses: number;
  href?: string;
};

type InsightDefinition = {
  rank: number;
  title: string;
  question: string;
  category: string;
  whyItMatters: string;
  selector: InsightSelector;
};

type InsightSelector =
  | "analystRight"
  | "analystWrong"
  | "firmWrong"
  | "firmRight"
  | "stockRight"
  | "stockWrong"
  | "worstSingleCall"
  | "bestSingleCall"
  | "bullishFaceplant"
  | "bearishFaceplant"
  | "underestimated"
  | "overestimated"
  | "optimisticAnalyst"
  | "conservativeAnalyst"
  | "optimisticFirm"
  | "pessimisticFirm"
  | "highVolumeRight"
  | "highVolumeWrong"
  | "bestLargeFirm"
  | "worstLargeFirm"
  | "stockDisagreement"
  | "analystError"
  | "firmError"
  | "mag7Right"
  | "mag7Wrong"
  | "aiRight"
  | "aiWrong"
  | "bearishWinner"
  | "neutralBad"
  | "upsideHallucination"
  | "missedRocket"
  | "sourceRight"
  | "sourceWrong"
  | "stockReturn"
  | "stockNegativeReturn";

const mag7 = new Set(["AAPL", "MSFT", "NVDA", "AMZN", "GOOG", "META", "TSLA"]);
const aiTickers = new Set(["NVDA", "AMD", "AVGO", "TSM", "ASML", "AMAT", "LRCX", "KLAC", "MU", "MRVL", "ARM"]);

const definitions: InsightDefinition[] = [
  {
    rank: 1,
    title: "Most right analyst",
    question: "Who has been the most right?",
    category: "Analysts",
    whyItMatters: "This is the cleanest signal for whose targets deserve attention before checking the raw call.",
    selector: "analystRight"
  },
  {
    rank: 2,
    title: "Most wrong analyst",
    question: "Who has been the most wrong?",
    category: "Analysts",
    whyItMatters: "A repeat miss pattern is more useful than one bad headline target.",
    selector: "analystWrong"
  },
  {
    rank: 3,
    title: "Worst analysts Hall of Shame",
    question: "Which analysts belong in the worst analysts hall of shame?",
    category: "Analysts",
    whyItMatters: "This highlights repeat offenders with enough scored calls to matter.",
    selector: "analystError"
  },
  {
    rank: 4,
    title: "Worst investment bank of all time",
    question: "Which investment bank has been the worst?",
    category: "Firms",
    whyItMatters: "Firm-level misses can reveal bad house views, not just a single analyst having a bad year.",
    selector: "firmWrong"
  },
  {
    rank: 5,
    title: "Best investment bank",
    question: "Which bank has been the most right?",
    category: "Firms",
    whyItMatters: "Useful when deciding whose targets deserve a second look during earnings season.",
    selector: "firmRight"
  },
  {
    rank: 6,
    title: "Biggest single target miss",
    question: "What was the worst individual price target?",
    category: "Calls",
    whyItMatters: "Single-call blowups are good candidates for quote review and source verification.",
    selector: "worstSingleCall"
  },
  {
    rank: 7,
    title: "Most precise single target",
    question: "Which price target landed closest?",
    category: "Calls",
    whyItMatters: "Precision outliers help identify calls worth reading for process and rationale.",
    selector: "bestSingleCall"
  },
  {
    rank: 8,
    title: "Biggest bullish faceplant",
    question: "Which bullish calls went the most wrong?",
    category: "Calls",
    whyItMatters: "Failed bullish calls are where investors are most likely to have lost money following the bank.",
    selector: "bullishFaceplant"
  },
  {
    rank: 9,
    title: "Biggest bearish faceplant",
    question: "Which bearish calls missed a rally?",
    category: "Calls",
    whyItMatters: "Bad bearish calls show who talked investors out of upside.",
    selector: "bearishFaceplant"
  },
  {
    rank: 10,
    title: "Most underestimated stock",
    question: "Which stock did analysts underestimate the most?",
    category: "Stocks",
    whyItMatters: "This finds stocks where analysts repeatedly set targets too low relative to outcomes.",
    selector: "underestimated"
  },
  {
    rank: 11,
    title: "Most overestimated stock",
    question: "Which stock did analysts overestimate the most?",
    category: "Stocks",
    whyItMatters: "This catches hype-heavy names where targets kept running ahead of the stock.",
    selector: "overestimated"
  },
  {
    rank: 12,
    title: "Most optimistic analyst",
    question: "Which analyst posts the most aggressive upside targets?",
    category: "Analysts",
    whyItMatters: "Aggressive target setters can be valuable, but only if the hit rate backs it up.",
    selector: "optimisticAnalyst"
  },
  {
    rank: 13,
    title: "Most conservative analyst",
    question: "Which analyst is consistently too cautious?",
    category: "Analysts",
    whyItMatters: "Conservative analysts may anchor expectations too low during compounding runs.",
    selector: "conservativeAnalyst"
  },
  {
    rank: 14,
    title: "Most optimistic bank",
    question: "Which bank pushes the most upside?",
    category: "Firms",
    whyItMatters: "House-style optimism matters when comparing price target spreads.",
    selector: "optimisticFirm"
  },
  {
    rank: 15,
    title: "Most pessimistic bank",
    question: "Which bank is the most cautious?",
    category: "Firms",
    whyItMatters: "Persistent caution can explain why some firms lag bull markets.",
    selector: "pessimisticFirm"
  },
  {
    rank: 16,
    title: "High-volume truth teller",
    question: "Who is most right among analysts with lots of calls?",
    category: "Analysts",
    whyItMatters: "Volume filters reduce one-hit wonders and make the leaderboard more investable.",
    selector: "highVolumeRight"
  },
  {
    rank: 17,
    title: "High-volume disaster",
    question: "Who is most wrong among analysts with lots of calls?",
    category: "Analysts",
    whyItMatters: "A high-volume miss record is more actionable than a small-sample miss.",
    selector: "highVolumeWrong"
  },
  {
    rank: 18,
    title: "Best large-bank hit rate",
    question: "Which large firm has the best hit rate?",
    category: "Firms",
    whyItMatters: "Large samples are better for comparing research franchises.",
    selector: "bestLargeFirm"
  },
  {
    rank: 19,
    title: "Worst large-bank hit rate",
    question: "Which large firm has the worst hit rate?",
    category: "Firms",
    whyItMatters: "This is a blunt but useful filter for discounting noisy research.",
    selector: "worstLargeFirm"
  },
  {
    rank: 20,
    title: "Most controversial stock",
    question: "Where do analysts disagree the most?",
    category: "Stocks",
    whyItMatters: "High dispersion names deserve extra diligence because consensus is unstable.",
    selector: "stockDisagreement"
  },
  {
    rank: 21,
    title: "Most right stock coverage",
    question: "Which stock has the most accurate analyst coverage?",
    category: "Stocks",
    whyItMatters: "If the crowd is usually right on a stock, consensus targets are more useful.",
    selector: "stockRight"
  },
  {
    rank: 22,
    title: "Most cursed stock coverage",
    question: "Which stock has the least accurate analyst coverage?",
    category: "Stocks",
    whyItMatters: "Some tickers punish analyst models more than others.",
    selector: "stockWrong"
  },
  {
    rank: 23,
    title: "Mag 7 truth teller",
    question: "Who has been right on the Magnificent 7?",
    category: "Mag 7",
    whyItMatters: "The largest weights in the market deserve their own leaderboard.",
    selector: "mag7Right"
  },
  {
    rank: 24,
    title: "Mag 7 miss machine",
    question: "Who has been wrong on the Magnificent 7?",
    category: "Mag 7",
    whyItMatters: "Bad calls on mega-cap tech can matter more than niche misses.",
    selector: "mag7Wrong"
  },
  {
    rank: 25,
    title: "AI trade truth teller",
    question: "Who has read the AI semiconductor trade best?",
    category: "AI",
    whyItMatters: "AI-linked semis have driven a large share of tech returns.",
    selector: "aiRight"
  },
  {
    rank: 26,
    title: "AI trade disaster",
    question: "Who got the AI semiconductor trade most wrong?",
    category: "AI",
    whyItMatters: "This flags analysts who fought or overpaid for the dominant theme.",
    selector: "aiWrong"
  },
  {
    rank: 27,
    title: "Best bearish call",
    question: "Which bearish call actually protected investors?",
    category: "Calls",
    whyItMatters: "A good sell or underperform call is rare and valuable.",
    selector: "bearishWinner"
  },
  {
    rank: 28,
    title: "Worst neutral call",
    question: "Which neutral calls were secretly terrible?",
    category: "Calls",
    whyItMatters: "Hold ratings can hide massive missed upside or downside.",
    selector: "neutralBad"
  },
  {
    rank: 29,
    title: "Upside hallucination award",
    question: "Which target promised upside that never came?",
    category: "Calls",
    whyItMatters: "This isolates optimistic targets paired with negative realized returns.",
    selector: "upsideHallucination"
  },
  {
    rank: 30,
    title: "Missed rocket award",
    question: "Who set a low target before a stock ripped?",
    category: "Calls",
    whyItMatters: "These calls show where analysts capped upside too early.",
    selector: "missedRocket"
  },
  {
    rank: 31,
    title: "Best source stream",
    question: "Which source is producing the best scored calls?",
    category: "Sources",
    whyItMatters: "Source quality matters before trusting automation at scale.",
    selector: "sourceRight"
  },
  {
    rank: 32,
    title: "Noisiest source stream",
    question: "Which source is producing the worst scored calls?",
    category: "Sources",
    whyItMatters: "This tells you where manual cleanup should focus first.",
    selector: "sourceWrong"
  },
  {
    rank: 33,
    title: "Best follow-the-call stock",
    question: "Which stock produced the best returns after analyst calls?",
    category: "Stocks",
    whyItMatters: "Strong post-call returns can reveal where analyst attention coincided with real momentum.",
    selector: "stockReturn"
  },
  {
    rank: 34,
    title: "Worst follow-the-call stock",
    question: "Which stock produced the worst returns after analyst calls?",
    category: "Stocks",
    whyItMatters: "This exposes names where calls repeatedly preceded weak forward returns.",
    selector: "stockNegativeReturn"
  },
  {
    rank: 35,
    title: "Firm target-error Hall of Shame",
    question: "Which firm has the biggest average target error?",
    category: "Firms",
    whyItMatters: "Large target errors point to bad valuation work even when direction is occasionally right.",
    selector: "firmError"
  }
];

export async function buildHallOfFameItems(): Promise<HallOfFameItem[]> {
  const facts = await getCallFacts();
  const model = buildComputedModel(facts);

  return definitions.map((definition) => {
    const rows = rowsForSelector(model, definition.selector).slice(0, 5);
    return {
      rank: definition.rank,
      title: definition.title,
      question: definition.question,
      category: definition.category,
      answer: summarizeAnswer(definition, rows),
      whyItMatters: definition.whyItMatters,
      confidence: confidenceLabel(rows),
      rows
    };
  });
}

export async function buildAccuracyTables(): Promise<AccuracyTables> {
  const facts = await getCallFacts();
  const stocks = await prisma.stock.findMany({
    select: { ticker: true, name: true },
    orderBy: { ticker: "asc" }
  });
  const model = buildComputedModel(facts);
  const minAnalystCalls = Math.max(5, Math.floor(percentile(model.analystAggs.map((item) => item.calls), 0.35)));
  const minInstitutionCalls = Math.max(10, Math.floor(percentile(model.firmAggs.map((item) => item.calls), 0.35)));

  const analysts = model.analystAggs.filter((item) => item.calls >= minAnalystCalls);
  const institutions = model.firmAggs.filter((item) => item.calls >= minInstitutionCalls);
  const scoredTickers = new Set(facts.map((fact) => fact.ticker));

  return {
    summary: {
      scoredCalls: facts.length,
      universeStockCount: stocks.length,
      scoredStockCount: scoredTickers.size,
      analystCount: model.analystAggs.length,
      institutionCount: model.firmAggs.length,
      minAnalystCalls,
      minInstitutionCalls
    },
    unscoredStocks: stocks.filter((stock) => !scoredTickers.has(stock.ticker)),
    bestAnalysts: leaderboardRows(
      analysts.sort((a, b) => rightScore(b) - rightScore(a) || b.calls - a.calls),
      "analyst"
    ),
    worstAnalysts: leaderboardRows(
      analysts.sort((a, b) => wrongScore(b) - wrongScore(a) || b.calls - a.calls),
      "analyst"
    ),
    bestInstitutions: leaderboardRows(
      institutions.sort((a, b) => rightScore(b) - rightScore(a) || b.calls - a.calls),
      "firm"
    ),
    worstInstitutions: leaderboardRows(
      institutions.sort((a, b) => wrongScore(b) - wrongScore(a) || b.calls - a.calls),
      "firm"
    ),
    analystInstitutionPairs: leaderboardRows(
      analysts.sort((a, b) => b.calls - a.calls || rightScore(b) - rightScore(a)),
      "analyst"
    )
  };
}

export async function answerLocalQuery(query: string): Promise<LocalQueryResult> {
  const normalizedQuery = query.trim();
  const items = await buildHallOfFameItems();
  const ranked = rankQueryMatches(normalizedQuery, items);
  const selected = ranked.slice(0, 8);
  const top = selected[0];

  return {
    query: normalizedQuery,
    answer: top
      ? `${top.title}: ${top.answer}`
      : "The local model did not find a precise match, so it returned the highest-ranked Hall of Fame items.",
    modelTrace: normalizedQuery
      ? `Local deterministic model matched "${normalizedQuery}" against ${items.length} computed insight cards.`
      : `Local deterministic model returned the top ${selected.length} Hall of Fame cards.`,
    items: selected
  };
}

function leaderboardRows(items: Aggregate[], mode: "analyst" | "firm"): AccuracyLeaderboardRow[] {
  return items.slice(0, 25).map((item, index) => ({
    rank: index + 1,
    name: item.label,
    institution: mode === "firm" ? item.label : item.sublabel,
    scoredCalls: item.calls,
    hits: item.hits,
    misses: item.misses,
    hitRate: item.hitRate,
    missRate: item.missRate,
    avgAbsTargetErrorPct: item.avgAbsError,
    avgForwardReturnPct: item.avgReturn,
    avgTargetUpsidePct: item.avgUpside,
    bullishMisses: item.bullishMisses,
    bearishMisses: item.bearishMisses
  }));
}

async function getCallFacts(): Promise<CallFact[]> {
  const calls = await prisma.analystCall.findMany({
    where: {
      priceTarget: { not: null },
      score: { isNot: null }
    },
    select: {
      id: true,
      callDate: true,
      rating: true,
      tone: true,
      priceTarget: true,
      currency: true,
      sourceUrl: true,
      stock: { select: { ticker: true, name: true, exchange: true } },
      analyst: { select: { name: true } },
      firm: { select: { name: true } },
      rawObservation: { select: { source: { select: { publisher: true, kind: true } } } },
      score: {
        select: {
          callDatePrice: true,
          targetHitWithin12mo: true,
          targetErrorPct: true,
          returnPct: true
        }
      }
    }
  });

  return calls
    .map((call) => {
      if (!call.score || call.priceTarget === null || call.score.targetHitWithin12mo === null) return null;
      const targetErrorPct = call.score.targetErrorPct ?? 0;
      const returnPct = call.score.returnPct ?? 0;
      const upsidePct = ((call.priceTarget - call.score.callDatePrice) / Math.max(Math.abs(call.score.callDatePrice), 1)) * 100;
      const stockExchange = call.stock.exchange ?? "";
      const priceCurrency = stockExchange === "KRX" ? "KRW" : "USD";

      if (isLikelyCurrencyMismatch(call.priceTarget, call.score.callDatePrice, call.currency, priceCurrency, targetErrorPct)) return null;

      return {
        id: call.id,
        ticker: call.stock.ticker,
        company: call.stock.name,
        analyst: call.analyst?.name ?? "Unknown analyst",
        firm: call.firm?.name ?? "Unknown firm",
        sourceName: call.rawObservation?.source.publisher ?? call.rawObservation?.source.kind ?? "Stored source",
        sourceUrl: call.sourceUrl,
        stockExchange,
        targetCurrency: call.currency,
        priceCurrency,
        callDate: call.callDate.toISOString().slice(0, 10),
        rating: call.rating ?? "Unknown rating",
        tone: call.tone,
        priceTarget: call.priceTarget,
        callDatePrice: call.score.callDatePrice,
        targetHitWithin12mo: call.score.targetHitWithin12mo,
        targetErrorPct,
        returnPct,
        upsidePct
      };
    })
    .filter((fact): fact is CallFact => Boolean(fact));
}

function buildComputedModel(facts: CallFact[]) {
  const analystAggs = buildAggregates(facts, "analyst", (fact) => ({
    key: `${fact.analyst}::${fact.firm}`,
    label: fact.analyst,
    sublabel: fact.firm
  })).filter((item) => item.label !== "Unknown analyst");

  const firmAggs = buildAggregates(facts, "firm", (fact) => ({
    key: fact.firm,
    label: fact.firm,
    sublabel: "Investment bank / research firm"
  })).filter((item) => item.label !== "Unknown firm");

  const stockAggs = buildAggregates(facts, "stock", (fact) => ({
    key: fact.ticker,
    label: fact.ticker,
    sublabel: fact.company,
    href: `/stocks/${fact.ticker}`
  }));

  const sourceAggs = buildAggregates(facts, "source", (fact) => ({
    key: fact.sourceName,
    label: fact.sourceName,
    sublabel: "Collected source stream"
  }));

  return {
    facts,
    analystAggs,
    firmAggs,
    stockAggs,
    sourceAggs
  };
}

function buildAggregates(
  facts: CallFact[],
  kind: Aggregate["kind"],
  descriptor: (fact: CallFact) => { key: string; label: string; sublabel: string; href?: string }
): Aggregate[] {
  const groups = new Map<string, { descriptor: ReturnType<typeof descriptor>; facts: CallFact[] }>();

  for (const fact of facts) {
    const item = descriptor(fact);
    const group = groups.get(item.key);
    if (group) {
      group.facts.push(fact);
    } else {
      groups.set(item.key, { descriptor: item, facts: [fact] });
    }
  }

  return Array.from(groups.values()).map(({ descriptor: item, facts: rows }) => {
    const hits = rows.filter((fact) => fact.targetHitWithin12mo).length;
    const misses = rows.length - hits;
    const hitRate = hits / rows.length;
    const missRate = misses / rows.length;
    return {
      key: item.key,
      label: item.label,
      sublabel: item.sublabel,
      kind,
      calls: rows.length,
      hits,
      misses,
      hitRate,
      missRate,
      avgAbsError: average(rows.map((fact) => Math.abs(fact.targetErrorPct))),
      avgReturn: average(rows.map((fact) => fact.returnPct)),
      avgUpside: average(rows.map((fact) => fact.upsidePct)),
      bullishMisses: rows.filter((fact) => fact.tone === "bullish" && !fact.targetHitWithin12mo).length,
      bearishMisses: rows.filter((fact) => fact.tone === "bearish" && !fact.targetHitWithin12mo).length,
      href: item.href
    };
  });
}

function rowsForSelector(model: ReturnType<typeof buildComputedModel>, selector: InsightSelector): InsightRow[] {
  const { facts, analystAggs, firmAggs, stockAggs, sourceAggs } = model;
  const minAnalystCalls = Math.max(3, Math.floor(percentile(analystAggs.map((item) => item.calls), 0.35)));
  const minFirmCalls = Math.max(5, Math.floor(percentile(firmAggs.map((item) => item.calls), 0.35)));
  const largeFirmCalls = Math.max(15, Math.floor(percentile(firmAggs.map((item) => item.calls), 0.65)));

  switch (selector) {
    case "analystRight":
      return aggregateRows(
        analystAggs
          .filter((item) => item.calls >= minAnalystCalls)
          .sort((a, b) => rightScore(b) - rightScore(a)),
        (item) => `${percent(item.hitRate)} hit rate`,
        (item) => `${item.hits}/${item.calls} hits, ${percent(item.avgAbsError / 100)} avg target error`
      );
    case "analystWrong":
      return aggregateRows(
        analystAggs
          .filter((item) => item.calls >= minAnalystCalls)
          .sort((a, b) => wrongScore(b) - wrongScore(a)),
        (item) => `${percent(item.missRate)} miss rate`,
        (item) => `${item.misses}/${item.calls} misses, ${percent(item.avgAbsError / 100)} avg target error`
      );
    case "firmWrong":
      return aggregateRows(
        firmAggs
          .filter((item) => item.calls >= minFirmCalls)
          .sort((a, b) => wrongScore(b) - wrongScore(a)),
        (item) => `${percent(item.missRate)} miss rate`,
        (item) => `${item.misses}/${item.calls} misses, ${percent(item.avgAbsError / 100)} avg target error`
      );
    case "firmRight":
      return aggregateRows(
        firmAggs
          .filter((item) => item.calls >= minFirmCalls)
          .sort((a, b) => rightScore(b) - rightScore(a)),
        (item) => `${percent(item.hitRate)} hit rate`,
        (item) => `${item.hits}/${item.calls} hits, ${percent(item.avgAbsError / 100)} avg target error`
      );
    case "stockRight":
      return aggregateRows(
        stockAggs.sort((a, b) => rightScore(b) - rightScore(a)),
        (item) => `${percent(item.hitRate)} hit rate`,
        (item) => `${item.hits}/${item.calls} hits across ${item.label}`
      );
    case "stockWrong":
      return aggregateRows(
        stockAggs.sort((a, b) => wrongScore(b) - wrongScore(a)),
        (item) => `${percent(item.missRate)} miss rate`,
        (item) => `${item.misses}/${item.calls} misses across ${item.label}`
      );
    case "worstSingleCall":
      return callRows(
        facts.sort((a, b) => Math.abs(b.targetErrorPct) - Math.abs(a.targetErrorPct)),
        (fact) => `${percent(Math.abs(fact.targetErrorPct) / 100)} error`,
        callDetail
      );
    case "bestSingleCall":
      return callRows(
        facts.filter((fact) => fact.targetHitWithin12mo).sort((a, b) => Math.abs(a.targetErrorPct) - Math.abs(b.targetErrorPct)),
        (fact) => `${percent(Math.abs(fact.targetErrorPct) / 100)} error`,
        callDetail
      );
    case "bullishFaceplant":
      return callRows(
        facts.filter((fact) => fact.tone === "bullish" && fact.returnPct < 0).sort((a, b) => a.returnPct - b.returnPct),
        (fact) => `${percent(fact.returnPct / 100)} return`,
        callDetail
      );
    case "bearishFaceplant":
      return callRows(
        facts.filter((fact) => fact.tone === "bearish" && fact.returnPct > 0).sort((a, b) => b.returnPct - a.returnPct),
        (fact) => `${percent(fact.returnPct / 100)} return`,
        callDetail
      );
    case "underestimated":
      return callRows(
        facts.filter((fact) => fact.targetErrorPct > 0).sort((a, b) => b.targetErrorPct - a.targetErrorPct),
        (fact) => `${percent(fact.targetErrorPct / 100)} above target`,
        callDetail
      );
    case "overestimated":
      return callRows(
        facts.filter((fact) => fact.targetErrorPct < 0).sort((a, b) => a.targetErrorPct - b.targetErrorPct),
        (fact) => `${percent(Math.abs(fact.targetErrorPct) / 100)} below target`,
        callDetail
      );
    case "optimisticAnalyst":
      return aggregateRows(
        analystAggs.filter((item) => item.calls >= minAnalystCalls).sort((a, b) => b.avgUpside - a.avgUpside),
        (item) => `${percent(item.avgUpside / 100)} avg target upside`,
        (item) => `${item.calls} scored calls, ${percent(item.hitRate)} hit rate`
      );
    case "conservativeAnalyst":
      return aggregateRows(
        analystAggs.filter((item) => item.calls >= minAnalystCalls).sort((a, b) => a.avgUpside - b.avgUpside),
        (item) => `${percent(item.avgUpside / 100)} avg target upside`,
        (item) => `${item.calls} scored calls, ${percent(item.hitRate)} hit rate`
      );
    case "optimisticFirm":
      return aggregateRows(
        firmAggs.filter((item) => item.calls >= minFirmCalls).sort((a, b) => b.avgUpside - a.avgUpside),
        (item) => `${percent(item.avgUpside / 100)} avg target upside`,
        (item) => `${item.calls} scored calls, ${percent(item.hitRate)} hit rate`
      );
    case "pessimisticFirm":
      return aggregateRows(
        firmAggs.filter((item) => item.calls >= minFirmCalls).sort((a, b) => a.avgUpside - b.avgUpside),
        (item) => `${percent(item.avgUpside / 100)} avg target upside`,
        (item) => `${item.calls} scored calls, ${percent(item.hitRate)} hit rate`
      );
    case "highVolumeRight":
      return aggregateRows(
        analystAggs.filter((item) => item.calls >= 10).sort((a, b) => rightScore(b) - rightScore(a)),
        (item) => `${percent(item.hitRate)} hit rate`,
        (item) => `${item.calls} scored calls, ${percent(item.avgAbsError / 100)} avg target error`
      );
    case "highVolumeWrong":
      return aggregateRows(
        analystAggs.filter((item) => item.calls >= 10).sort((a, b) => wrongScore(b) - wrongScore(a)),
        (item) => `${percent(item.missRate)} miss rate`,
        (item) => `${item.calls} scored calls, ${percent(item.avgAbsError / 100)} avg target error`
      );
    case "bestLargeFirm":
      return aggregateRows(
        firmAggs.filter((item) => item.calls >= largeFirmCalls).sort((a, b) => rightScore(b) - rightScore(a)),
        (item) => `${percent(item.hitRate)} hit rate`,
        (item) => `${item.calls} scored calls`
      );
    case "worstLargeFirm":
      return aggregateRows(
        firmAggs.filter((item) => item.calls >= largeFirmCalls).sort((a, b) => wrongScore(b) - wrongScore(a)),
        (item) => `${percent(item.missRate)} miss rate`,
        (item) => `${item.calls} scored calls`
      );
    case "stockDisagreement":
      return aggregateRows(
        stockAggs
          .map((stock) => ({ ...stock, avgAbsError: stockDispersion(facts.filter((fact) => fact.ticker === stock.label)) }))
          .sort((a, b) => b.avgAbsError - a.avgAbsError),
        (item) => `${percent(item.avgAbsError / 100)} target dispersion`,
        (item) => `${item.calls} calls with wide target spread`
      );
    case "analystError":
      return aggregateRows(
        analystAggs.filter((item) => item.calls >= minAnalystCalls).sort((a, b) => b.avgAbsError - a.avgAbsError),
        (item) => `${percent(item.avgAbsError / 100)} avg target error`,
        (item) => `${item.calls} scored calls, ${percent(item.missRate)} miss rate`
      );
    case "firmError":
      return aggregateRows(
        firmAggs.filter((item) => item.calls >= minFirmCalls).sort((a, b) => b.avgAbsError - a.avgAbsError),
        (item) => `${percent(item.avgAbsError / 100)} avg target error`,
        (item) => `${item.calls} scored calls, ${percent(item.missRate)} miss rate`
      );
    case "mag7Right":
      return callRows(
        facts.filter((fact) => mag7.has(fact.ticker) && fact.targetHitWithin12mo).sort((a, b) => Math.abs(a.targetErrorPct) - Math.abs(b.targetErrorPct)),
        (fact) => `${percent(Math.abs(fact.targetErrorPct) / 100)} error`,
        callDetail
      );
    case "mag7Wrong":
      return callRows(
        facts.filter((fact) => mag7.has(fact.ticker) && !fact.targetHitWithin12mo).sort((a, b) => Math.abs(b.targetErrorPct) - Math.abs(a.targetErrorPct)),
        (fact) => `${percent(Math.abs(fact.targetErrorPct) / 100)} error`,
        callDetail
      );
    case "aiRight":
      return callRows(
        facts.filter((fact) => aiTickers.has(fact.ticker) && fact.targetHitWithin12mo).sort((a, b) => Math.abs(a.targetErrorPct) - Math.abs(b.targetErrorPct)),
        (fact) => `${percent(Math.abs(fact.targetErrorPct) / 100)} error`,
        callDetail
      );
    case "aiWrong":
      return callRows(
        facts.filter((fact) => aiTickers.has(fact.ticker) && !fact.targetHitWithin12mo).sort((a, b) => Math.abs(b.targetErrorPct) - Math.abs(a.targetErrorPct)),
        (fact) => `${percent(Math.abs(fact.targetErrorPct) / 100)} error`,
        callDetail
      );
    case "bearishWinner":
      return callRows(
        facts.filter((fact) => fact.tone === "bearish" && fact.returnPct < 0).sort((a, b) => a.returnPct - b.returnPct),
        (fact) => `${percent(fact.returnPct / 100)} return`,
        callDetail
      );
    case "neutralBad":
      return callRows(
        facts.filter((fact) => fact.tone === "neutral" || /hold|neutral|market perform|equal-weight|sector perform/i.test(fact.rating)).sort((a, b) => Math.abs(b.returnPct) - Math.abs(a.returnPct)),
        (fact) => `${percent(fact.returnPct / 100)} return after neutral call`,
        callDetail
      );
    case "upsideHallucination":
      return callRows(
        facts.filter((fact) => fact.upsidePct > 20 && fact.returnPct < 0).sort((a, b) => b.upsidePct - a.upsidePct),
        (fact) => `${percent(fact.upsidePct / 100)} promised upside`,
        callDetail
      );
    case "missedRocket":
      return callRows(
        facts.filter((fact) => fact.targetErrorPct > 25 && fact.returnPct > 25).sort((a, b) => b.returnPct - a.returnPct),
        (fact) => `${percent(fact.returnPct / 100)} return`,
        callDetail
      );
    case "sourceRight":
      return aggregateRows(
        sourceAggs.sort((a, b) => rightScore(b) - rightScore(a)),
        (item) => `${percent(item.hitRate)} hit rate`,
        (item) => `${item.calls} scored calls from ${item.label}`
      );
    case "sourceWrong":
      return aggregateRows(
        sourceAggs.sort((a, b) => wrongScore(b) - wrongScore(a)),
        (item) => `${percent(item.missRate)} miss rate`,
        (item) => `${item.calls} scored calls from ${item.label}`
      );
    case "stockReturn":
      return aggregateRows(
        stockAggs.sort((a, b) => b.avgReturn - a.avgReturn),
        (item) => `${percent(item.avgReturn / 100)} avg forward return`,
        (item) => `${item.calls} scored calls`
      );
    case "stockNegativeReturn":
      return aggregateRows(
        stockAggs.sort((a, b) => a.avgReturn - b.avgReturn),
        (item) => `${percent(item.avgReturn / 100)} avg forward return`,
        (item) => `${item.calls} scored calls`
      );
  }
}

function aggregateRows(items: Aggregate[], metric: (item: Aggregate) => string, detail: (item: Aggregate) => string): InsightRow[] {
  return items.slice(0, 5).map((item) => ({
    label: item.label,
    sublabel: item.sublabel,
    metric: metric(item),
    detail: detail(item),
    href: item.href
  }));
}

function callRows(items: CallFact[], metric: (item: CallFact) => string, detail: (item: CallFact) => string): InsightRow[] {
  return items.slice(0, 5).map((fact) => ({
    label: `${fact.analyst} on ${fact.ticker}`,
    sublabel: fact.firm,
    metric: metric(fact),
    detail: detail(fact),
    href: `/stocks/${fact.ticker}`
  }));
}

function callDetail(fact: CallFact) {
  return `${fact.callDate} ${fact.rating}; target ${formatMoney(fact.priceTarget, fact.targetCurrency)} vs call-date price ${formatMoney(fact.callDatePrice, fact.priceCurrency)}`;
}

function isLikelyCurrencyMismatch(
  priceTarget: number,
  callDatePrice: number,
  targetCurrency: string,
  priceCurrency: string,
  targetErrorPct: number
) {
  if (targetCurrency !== priceCurrency) return true;
  const ratio = Math.max(priceTarget, callDatePrice) / Math.max(Math.min(priceTarget, callDatePrice), 1);
  return Math.abs(targetErrorPct) > 1000 && ratio > 50;
}

function rightScore(item: Aggregate) {
  return item.hitRate * 100 - item.avgAbsError * 0.25 + Math.log10(item.calls + 1) * 8;
}

function wrongScore(item: Aggregate) {
  return item.missRate * 100 + item.avgAbsError * 0.25 + Math.log10(item.calls + 1) * 6;
}

function stockDispersion(facts: CallFact[]) {
  if (facts.length < 2) return 0;
  const avg = average(facts.map((fact) => fact.upsidePct));
  return Math.sqrt(average(facts.map((fact) => (fact.upsidePct - avg) ** 2)));
}

function summarizeAnswer(definition: InsightDefinition, rows: InsightRow[]) {
  if (!rows.length) return "Not enough scored calls yet for this ranking.";
  const winner = rows[0];
  return `${winner.label} leads this cut with ${winner.metric}. ${winner.detail}.`;
}

function confidenceLabel(rows: InsightRow[]) {
  if (rows.length >= 5) return "strong";
  if (rows.length >= 3) return "moderate";
  return "thin sample";
}

function rankQueryMatches(query: string, items: HallOfFameItem[]) {
  if (!query) return items.slice(0, 8);
  const queryTokens = tokenize(query);

  return [...items]
    .map((item) => {
      const haystack = tokenize(`${item.title} ${item.question} ${item.category} ${item.answer} ${item.whyItMatters}`);
      let score = item.rank <= 5 ? 2 : 0;
      for (const token of queryTokens) {
        if (haystack.includes(token)) score += token.length > 4 ? 4 : 2;
      }
      if (/wrong|worst|bad|shame|disaster/i.test(query) && /wrong|worst|shame|disaster|faceplant|miss/i.test(item.title)) score += 8;
      if (/right|best|accurate|truth/i.test(query) && /right|best|precise|truth/i.test(item.title)) score += 8;
      if (/bank|firm|investment/i.test(query) && item.category === "Firms") score += 8;
      if (/analyst|person|who/i.test(query) && item.category === "Analysts") score += 6;
      if (/mag|magnificent|seven|7/i.test(query) && item.category === "Mag 7") score += 10;
      if (/ai|semiconductor|chip|nvidia|nvda/i.test(query) && item.category === "AI") score += 10;
      return { item, score };
    })
    .sort((a, b) => b.score - a.score || a.item.rank - b.item.rank)
    .map(({ item }) => item);
}

function tokenize(value: string) {
  const stopWords = new Set(["the", "has", "been", "who", "what", "which", "with", "from", "this", "that", "most", "all"]);
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((token) => token.length > 1 && !stopWords.has(token));
}

function average(values: number[]) {
  const clean = values.filter((value) => Number.isFinite(value));
  return clean.length ? clean.reduce((sum, value) => sum + value, 0) / clean.length : 0;
}

function percentile(values: number[], pct: number) {
  const sorted = values.filter((value) => Number.isFinite(value)).sort((a, b) => a - b);
  if (!sorted.length) return 0;
  const index = Math.min(sorted.length - 1, Math.max(0, Math.floor(sorted.length * pct)));
  return sorted[index];
}

function percent(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "percent",
    maximumFractionDigits: Math.abs(value) < 0.1 ? 1 : 0
  }).format(value);
}
