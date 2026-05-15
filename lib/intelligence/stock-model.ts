import { prisma } from "@/lib/db/prisma";
import { formatMoney } from "@/lib/data/format";

type StockCallFact = {
  ticker: string;
  company: string;
  analyst: string;
  institution: string;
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

export type StockAccuracyRow = {
  rank: number;
  name: string;
  institution: string;
  identity: IdentityVisual;
  institutionIdentity: IdentityVisual;
  scoredCalls: number;
  hits: number;
  misses: number;
  hitRate: number;
  missRate: number;
  avgAbsTargetErrorPct: number;
  avgForwardReturnPct: number;
  avgTargetUpsidePct: number;
  bestCall?: string;
  worstCall?: string;
};

export type IdentityVisual = {
  initials: string;
  tone: string;
  imageUrl?: string;
  imageSourceUrl?: string;
  imageKind: "photo" | "logo" | "fallback";
};

export type StockTargetSummary = {
  sampleLabel: string;
  targetCount: number;
  averageTarget: number | null;
  medianTarget: number | null;
  lowTarget: number | null;
  highTarget: number | null;
  currentClose: number | null;
  impliedUpsidePct: number | null;
  targetSpreadPct: number | null;
  bullishShare: number;
  neutralShare: number;
  bearishShare: number;
};

export type StockTargetRow = {
  rank: number;
  name: string;
  institution: string;
  identity: IdentityVisual;
  institutionIdentity: IdentityVisual;
  calls: number;
  averageTarget: number;
  medianTarget: number;
  latestTarget: number;
  latestRating: string;
  latestCallDate: string;
  impliedUpsidePct: number | null;
  hitRate: number;
  avgAbsTargetErrorPct: number;
};

export type StockInsightModel = {
  ticker: string;
  company: string;
  summary: {
    scoredCalls: number;
    analysts: number;
    institutions: number;
    minAnalystCalls: number;
    minInstitutionCalls: number;
  };
  insight: string;
  targetSummary: StockTargetSummary;
  analystTargetAverages: StockTargetRow[];
  institutionTargetAverages: StockTargetRow[];
  bestAnalysts: StockAccuracyRow[];
  worstAnalysts: StockAccuracyRow[];
  bestInstitutions: StockAccuracyRow[];
  worstInstitutions: StockAccuracyRow[];
};

type Aggregate = {
  key: string;
  name: string;
  institution: string;
  facts: StockCallFact[];
  calls: number;
  hits: number;
  misses: number;
  hitRate: number;
  missRate: number;
  avgAbsTargetErrorPct: number;
  avgForwardReturnPct: number;
  avgTargetUpsidePct: number;
  bestCall?: StockCallFact;
  worstCall?: StockCallFact;
};

export async function buildStockInsightModel(ticker: string): Promise<StockInsightModel> {
  const [facts, latestPrice] = await Promise.all([getStockCallFacts(ticker), getLatestClose(ticker)]);
  const stock = facts[0] ?? (await prisma.stock.findUnique({ where: { ticker }, select: { ticker: true, name: true } }));
  const analystAggs = buildAggregates(facts, (fact) => ({
    key: `${fact.analyst}::${fact.institution}`,
    name: fact.analyst,
    institution: fact.institution
  })).filter((row) => row.name !== "Unknown analyst");
  const institutionAggs = buildAggregates(facts, (fact) => ({
    key: fact.institution,
    name: fact.institution,
    institution: fact.institution
  })).filter((row) => row.name !== "Unknown firm");
  const minAnalystCalls = Math.max(3, Math.floor(percentile(analystAggs.map((row) => row.calls), 0.35)));
  const minInstitutionCalls = Math.max(5, Math.floor(percentile(institutionAggs.map((row) => row.calls), 0.35)));
  const analystSample = analystAggs.filter((row) => row.calls >= minAnalystCalls);
  const institutionSample = institutionAggs.filter((row) => row.calls >= minInstitutionCalls);
  const bestAnalysts = tableRows(analystSample.sort((a, b) => rightScore(b) - rightScore(a) || b.calls - a.calls), "analyst");
  const worstAnalysts = tableRows(analystSample.sort((a, b) => wrongScore(b) - wrongScore(a) || b.calls - a.calls), "analyst");
  const bestInstitutions = tableRows(institutionSample.sort((a, b) => rightScore(b) - rightScore(a) || b.calls - a.calls), "institution");
  const worstInstitutions = tableRows(institutionSample.sort((a, b) => wrongScore(b) - wrongScore(a) || b.calls - a.calls), "institution");
  const targetSummary = buildTargetSummary(facts, latestPrice);
  const analystTargetAverages = targetRows(analystSample, latestPrice, "analyst");
  const institutionTargetAverages = targetRows(institutionSample, latestPrice, "institution");

  const baseModel = {
    ticker: stock?.ticker ?? ticker,
    company: stockCompanyName(stock) ?? ticker,
    summary: {
      scoredCalls: facts.length,
      analysts: analystAggs.length,
      institutions: institutionAggs.length,
      minAnalystCalls,
      minInstitutionCalls
    },
    insight: "",
    targetSummary,
    analystTargetAverages,
    institutionTargetAverages,
    bestAnalysts,
    worstAnalysts,
    bestInstitutions,
    worstInstitutions
  };

  const insight = process.env.STOCK_PAGE_USE_LOCAL_LLM === "true" ? await generateStockInsight(baseModel) : localInsight(baseModel);

  return {
    ...baseModel,
    insight
  };
}

function stockCompanyName(stock: StockCallFact | { name: string } | null) {
  if (!stock) return undefined;
  return "company" in stock ? stock.company : stock.name;
}

async function getStockCallFacts(ticker: string): Promise<StockCallFact[]> {
  const calls = await prisma.analystCall.findMany({
    where: {
      stock: { ticker },
      priceTarget: { not: null },
      score: { isNot: null }
    },
    select: {
      callDate: true,
      rating: true,
      tone: true,
      priceTarget: true,
      currency: true,
      stock: { select: { ticker: true, name: true, exchange: true } },
      analyst: { select: { name: true } },
      firm: { select: { name: true } },
      score: {
        select: {
          callDatePrice: true,
          targetHitWithin12mo: true,
          targetErrorPct: true,
          returnPct: true
        }
      }
    },
    orderBy: { callDate: "desc" }
  });

  return calls
    .map((call) => {
      if (!call.score || call.priceTarget === null || call.score.targetHitWithin12mo === null) return null;
      const targetErrorPct = call.score.targetErrorPct ?? 0;
      const returnPct = call.score.returnPct ?? 0;
      const callDatePrice = call.score.callDatePrice;
      const priceCurrency = call.stock.exchange === "KRX" ? "KRW" : "USD";
      if (isLikelyCurrencyMismatch(call.priceTarget, callDatePrice, call.currency, priceCurrency, targetErrorPct)) return null;

      return {
        ticker: call.stock.ticker,
        company: call.stock.name,
        analyst: call.analyst?.name ?? "Unknown analyst",
        institution: call.firm?.name ?? "Unknown firm",
        callDate: call.callDate.toISOString().slice(0, 10),
        rating: call.rating ?? "Unknown rating",
        tone: call.tone,
        priceTarget: call.priceTarget,
        callDatePrice,
        targetHitWithin12mo: call.score.targetHitWithin12mo,
        targetErrorPct,
        returnPct,
        upsidePct: ((call.priceTarget - callDatePrice) / Math.max(Math.abs(callDatePrice), 1)) * 100
      };
    })
    .filter((fact): fact is StockCallFact => Boolean(fact));
}

async function getLatestClose(ticker: string) {
  const price = await prisma.stockPrice.findFirst({
    where: { stock: { ticker } },
    select: { adjusted: true },
    orderBy: { date: "desc" }
  });
  return price?.adjusted ?? null;
}

function buildAggregates(facts: StockCallFact[], descriptor: (fact: StockCallFact) => { key: string; name: string; institution: string }) {
  const groups = new Map<string, { descriptor: ReturnType<typeof descriptor>; facts: StockCallFact[] }>();
  for (const fact of facts) {
    const item = descriptor(fact);
    const group = groups.get(item.key);
    if (group) group.facts.push(fact);
    else groups.set(item.key, { descriptor: item, facts: [fact] });
  }

  return Array.from(groups.values()).map(({ descriptor: item, facts: rows }): Aggregate => {
    const hits = rows.filter((fact) => fact.targetHitWithin12mo).length;
    const sortedByError = [...rows].sort((a, b) => Math.abs(a.targetErrorPct) - Math.abs(b.targetErrorPct));
    return {
      key: item.key,
      name: item.name,
      institution: item.institution,
      facts: rows,
      calls: rows.length,
      hits,
      misses: rows.length - hits,
      hitRate: hits / rows.length,
      missRate: (rows.length - hits) / rows.length,
      avgAbsTargetErrorPct: average(rows.map((fact) => Math.abs(fact.targetErrorPct))),
      avgForwardReturnPct: average(rows.map((fact) => fact.returnPct)),
      avgTargetUpsidePct: average(rows.map((fact) => fact.upsidePct)),
      bestCall: sortedByError[0],
      worstCall: sortedByError.at(-1)
    };
  });
}

function tableRows(items: Aggregate[], mode: "analyst" | "institution"): StockAccuracyRow[] {
  return items.slice(0, 10).map((item, index) => ({
    rank: index + 1,
    name: item.name,
    institution: item.institution,
    identity: mode === "analyst" ? analystIdentityFor(item.name, item.institution) : institutionIdentityFor(item.name),
    institutionIdentity: institutionIdentityFor(item.institution),
    scoredCalls: item.calls,
    hits: item.hits,
    misses: item.misses,
    hitRate: item.hitRate,
    missRate: item.missRate,
    avgAbsTargetErrorPct: item.avgAbsTargetErrorPct,
    avgForwardReturnPct: item.avgForwardReturnPct,
    avgTargetUpsidePct: item.avgTargetUpsidePct,
    bestCall: item.bestCall ? callSummary(item.bestCall) : undefined,
    worstCall: item.worstCall ? callSummary(item.worstCall) : undefined
  }));
}

function buildTargetSummary(facts: StockCallFact[], latestPrice: number | null): StockTargetSummary {
  const targets = recentTargetFacts(facts);
  const targetValues = targets.map((fact) => fact.priceTarget).filter(isFiniteNumber);
  const averageTarget = averageOrNull(targetValues);
  const lowTarget = targetValues.length ? Math.min(...targetValues) : null;
  const highTarget = targetValues.length ? Math.max(...targetValues) : null;
  const bullishCount = targets.filter((fact) => fact.tone === "bullish").length;
  const neutralCount = targets.filter((fact) => fact.tone === "neutral").length;
  const bearishCount = targets.filter((fact) => fact.tone === "bearish").length;

  return {
    sampleLabel: targets.length === facts.length ? "all scored targets" : "latest 180 days",
    targetCount: targets.length,
    averageTarget,
    medianTarget: median(targetValues),
    lowTarget,
    highTarget,
    currentClose: latestPrice,
    impliedUpsidePct: averageTarget !== null && latestPrice ? ((averageTarget - latestPrice) / Math.max(Math.abs(latestPrice), 1)) * 100 : null,
    targetSpreadPct: highTarget !== null && lowTarget !== null && averageTarget ? ((highTarget - lowTarget) / Math.max(Math.abs(averageTarget), 1)) * 100 : null,
    bullishShare: targets.length ? bullishCount / targets.length : 0,
    neutralShare: targets.length ? neutralCount / targets.length : 0,
    bearishShare: targets.length ? bearishCount / targets.length : 0
  };
}

function targetRows(items: Aggregate[], latestPrice: number | null, mode: "analyst" | "institution"): StockTargetRow[] {
  return [...items]
    .map((item) => {
      const targets = recentTargetFacts(item.facts);
      const values = targets.map((fact) => fact.priceTarget).filter(isFiniteNumber);
      const averageTarget = averageOrNull(values);
      const latestFact = targets[0] ?? item.facts[0];
      if (averageTarget === null || !latestFact) return null;
      return {
        rank: 0,
        name: item.name,
        institution: item.institution,
        identity: mode === "analyst" ? analystIdentityFor(item.name, item.institution) : institutionIdentityFor(item.name),
        institutionIdentity: institutionIdentityFor(item.institution),
        calls: targets.length,
        averageTarget,
        medianTarget: median(values) ?? averageTarget,
        latestTarget: latestFact.priceTarget,
        latestRating: latestFact.rating,
        latestCallDate: latestFact.callDate,
        impliedUpsidePct: latestPrice ? ((averageTarget - latestPrice) / Math.max(Math.abs(latestPrice), 1)) * 100 : null,
        hitRate: item.hitRate,
        avgAbsTargetErrorPct: item.avgAbsTargetErrorPct
      };
    })
    .filter((row): row is Omit<StockTargetRow, "rank"> & { rank: number } => Boolean(row))
    .sort((a, b) => Math.abs(b.impliedUpsidePct ?? 0) - Math.abs(a.impliedUpsidePct ?? 0) || b.calls - a.calls)
    .slice(0, mode === "analyst" ? 8 : 8)
    .map((row, index) => ({ ...row, rank: index + 1 }));
}

function recentTargetFacts(facts: StockCallFact[]) {
  if (!facts.length) return [];
  const newest = facts.reduce((latest, fact) => (fact.callDate > latest ? fact.callDate : latest), facts[0].callDate);
  const cutoff = new Date(`${newest}T00:00:00.000Z`);
  cutoff.setUTCDate(cutoff.getUTCDate() - 180);
  const cutoffKey = cutoff.toISOString().slice(0, 10);
  const recent = facts.filter((fact) => fact.callDate >= cutoffKey);
  return recent.length >= 5 ? recent : facts.slice(0, Math.min(100, facts.length));
}

function analystIdentityFor(name: string, institution: string): IdentityVisual {
  const visual = identityFor(name);
  const photo = analystPhotoUrls[`${normalizeIdentityKey(name)}::${normalizeIdentityKey(institution)}`] ?? analystPhotoUrls[normalizeIdentityKey(name)];
  if (photo) {
    return {
      ...visual,
      imageUrl: photo.imageUrl,
      imageSourceUrl: photo.sourceUrl,
      imageKind: "photo"
    };
  }

  const firmVisual = institutionIdentityFor(institution);
  if (!firmVisual.imageUrl) return visual;
  return {
    ...visual,
    imageUrl: firmVisual.imageUrl,
    imageSourceUrl: firmVisual.imageSourceUrl,
    imageKind: "logo"
  };
}

function institutionIdentityFor(name: string): IdentityVisual {
  const visual = identityFor(name);
  const domain = institutionDomains[normalizeInstitutionKey(name)];
  if (!domain) return visual;
  return {
    ...visual,
    imageUrl: `https://www.google.com/s2/favicons?domain=${domain}&sz=128`,
    imageSourceUrl: `https://${domain}`,
    imageKind: "logo"
  };
}

function identityFor(name: string): IdentityVisual {
  const clean = name.trim() || "Unknown";
  const words = clean.split(/\s+/).filter((word) => !/^(of|and|the|group|research|securities|capital)$/i.test(word));
  const initials = words
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("") || clean.slice(0, 2).toUpperCase();
  return {
    initials,
    tone: identityTones[hashString(clean) % identityTones.length],
    imageKind: "fallback"
  };
}

function normalizeIdentityKey(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function normalizeInstitutionKey(value: string) {
  return normalizeIdentityKey(value)
    .replace(/&/g, "and")
    .replace(/\b(?:llc|inc|corp|corporation|company|co|ltd|limited|plc|ag|sa|group|research|securities|capital|markets|equity research)\b/g, "")
    .replace(/[^\w]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const analystPhotoUrls: Record<string, { imageUrl: string; sourceUrl: string }> = {
  "daniel ives::wedbush": {
    imageUrl: "https://www.wedbush.com/wp-content/uploads/2024/08/Wedbush.com_208x250DanI.jpg",
    sourceUrl: "https://www.wedbush.com/analysts/daniel-ives/"
  },
  "gordon johnson::glj research": {
    imageUrl: "https://glj-research.com/wp-content/uploads/2022/10/Gordon-Johnson.png",
    sourceUrl: "https://glj-research.com/"
  },
  "gordon l. johnson::glj research": {
    imageUrl: "https://glj-research.com/wp-content/uploads/2022/10/Gordon-Johnson.png",
    sourceUrl: "https://glj-research.com/"
  },
  "rob wertheimer::melius research": {
    imageUrl: "https://www.meliusresearch.com/wp-content/uploads/2021/09/MeliusBio_Rob-Wertheimer-2021.jpg",
    sourceUrl: "https://www.meliusresearch.com/about-melius/rob-wertheimer/"
  }
};

const institutionDomains: Record<string, string> = {
  "arete": "arete.net",
  "argus": "argusresearch.com",
  "b of a": "bankofamerica.com",
  "b riley": "brileyfin.com",
  "baird": "rwbaird.com",
  "bank of america": "bankofamerica.com",
  "barclays": "barclays.com",
  "bernstein": "bernsteinresearch.com",
  "canaccord genuity": "canaccordgenuity.com",
  "cantor fitzgerald": "cantor.com",
  "cfra": "cfraresearch.com",
  "citigroup": "citigroup.com",
  "citi": "citigroup.com",
  "cowen": "tdcowen.com",
  "credit suisse": "credit-suisse.com",
  "d a davidson": "dadavidson.com",
  "daiwa": "daiwa-grp.jp",
  "deutsche bank": "db.com",
  "evercore isi": "evercore.com",
  "freedom broker": "ffin.kz",
  "glj": "gljresearch.com",
  "goldman sachs": "goldmansachs.com",
  "guggenheim": "guggenheimpartners.com",
  "hsbc": "hsbc.com",
  "jefferies": "jefferies.com",
  "jmp": "jmpg.com",
  "jpmorgan": "jpmorganchase.com",
  "jp morgan": "jpmorganchase.com",
  "benchmark": "benchmarkcompany.com",
  "kgi": "kgieworld.com",
  "keybanc": "key.com",
  "loop": "loopcapital.com",
  "melius": "meliusresearch.com",
  "mizuho": "mizuhoamericas.com",
  "morgan stanley": "morganstanley.com",
  "needham": "needhamco.com",
  "nomura": "nomura.com",
  "oppenheimer": "opco.com",
  "piper sandler": "psc.com",
  "raymond james": "raymondjames.com",
  "rbc": "rbccm.com",
  "rbc capital": "rbccm.com",
  "rosenblatt": "rblt.com",
  "roth mkm": "roth.com",
  "scotiabank": "scotiabank.com",
  "stifel": "stifel.com",
  "susquehanna": "sig.com",
  "td cowen": "tdcowen.com",
  "tigress financial": "tigressfinancialpartners.com",
  "truist": "truist.com",
  "ubs": "ubs.com",
  "wedbush": "wedbush.com",
  "wells fargo": "wellsfargo.com",
  "wolf": "wolferesearch.com"
};

async function generateStockInsight(model: Omit<StockInsightModel, "insight">): Promise<string> {
  const localUrl = process.env.LOCAL_LLM_URL ?? "http://127.0.0.1:11434/api/generate";
  const localModel = process.env.LOCAL_LLM_MODEL ?? process.env.OLLAMA_MODEL ?? "qwen2.5:7b";
  const groundedInsight = localInsight(model);

  try {
    const response = await fetch(localUrl, {
      method: "POST",
      signal: AbortSignal.timeout(4500),
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify({
        model: localModel,
        stream: false,
        options: {
          temperature: 0.2,
          num_predict: 160
        },
        prompt: `Use only the supplied scored accuracy leaderboard data. Do not write investment advice. Do not mention any analyst, institution, rating, or target unless it appears in the data below.

Write exactly 3 short sentences about the most interesting accuracy pattern for ${model.ticker} ${model.company}.
Sentence 1: strongest analyst.
Sentence 2: weakest analyst.
Sentence 3: strongest and weakest institution.

Data:
${JSON.stringify({
  summary: model.summary,
  bestAnalysts: model.bestAnalysts.slice(0, 3),
  worstAnalysts: model.worstAnalysts.slice(0, 3),
  bestInstitutions: model.bestInstitutions.slice(0, 3),
  worstInstitutions: model.worstInstitutions.slice(0, 3)
})}

Grounded example style:
${groundedInsight}`
      })
    });
    if (!response.ok) return groundedInsight;
    const payload = (await response.json()) as { response?: string; output?: string; text?: string };
    const text = (payload.response ?? payload.output ?? payload.text)?.trim();
    if (text && isGroundedInsight(text, model)) return text;
    return groundedInsight;
  } catch {
    return groundedInsight;
  }
}

function isGroundedInsight(text: string | undefined, model: Omit<StockInsightModel, "insight">) {
  if (!text || text.length > 700) return false;
  const allowedNames = new Set([
    ...model.bestAnalysts.slice(0, 3).flatMap((row) => [row.name, row.institution]),
    ...model.worstAnalysts.slice(0, 3).flatMap((row) => [row.name, row.institution]),
    ...model.bestInstitutions.slice(0, 3).map((row) => row.name),
    ...model.worstInstitutions.slice(0, 3).map((row) => row.name),
    model.ticker,
    model.company
  ]);
  const suspiciousRecommendationWords = /\b(recommendation|undervalued|overvalued|buy|sell|outperform|underperform|target price|growth prospects|valuation)\b/i;
  if (suspiciousRecommendationWords.test(text)) return false;
  for (const required of [
    model.bestAnalysts[0]?.name,
    model.worstAnalysts[0]?.name,
    model.bestInstitutions[0]?.name,
    model.worstInstitutions[0]?.name
  ].filter(Boolean)) {
    if (!text.includes(required as string)) return false;
  }
  const capitalizedPhrases = text.match(/\b[A-Z][A-Za-z'.-]*(?:\s+[A-Z][A-Za-z'.-]*){0,3}\b/g) ?? [];
  return capitalizedPhrases.every((phrase) => {
    if (/^(The|This|Data|Sentence|Institution|Analyst|TSLA|USD)$/.test(phrase)) return true;
    return Array.from(allowedNames).some((name) => name.includes(phrase) || phrase.includes(name));
  });
}

function localInsight(model: Omit<StockInsightModel, "insight">) {
  if (!model.summary.scoredCalls) return `No scored calls are available yet for ${model.ticker}.`;
  const bestAnalyst = model.bestAnalysts[0];
  const worstAnalyst = model.worstAnalysts[0];
  const bestInstitution = model.bestInstitutions[0];
  const worstInstitution = model.worstInstitutions[0];
  const parts = [
    bestAnalyst ? `${bestAnalyst.name} is the strongest analyst signal with ${formatPercent(bestAnalyst.hitRate)} hit rate over ${bestAnalyst.scoredCalls} scored calls.` : null,
    worstAnalyst ? `${worstAnalyst.name} screens weakest with ${formatPercent(worstAnalyst.missRate)} miss rate and ${formatNumber(worstAnalyst.avgAbsTargetErrorPct)}% average target error.` : null,
    bestInstitution && worstInstitution
      ? `${bestInstitution.name} leads institutions, while ${worstInstitution.name} has the roughest record on this stock.`
      : null
  ];
  return parts.filter(Boolean).join(" ");
}

function callSummary(fact: StockCallFact) {
  return `${fact.callDate} ${fact.rating}; target ${formatMoney(fact.priceTarget, "USD")} vs close ${formatMoney(fact.callDatePrice, "USD")}`;
}

function rightScore(item: Aggregate) {
  return item.hitRate * 100 - item.avgAbsTargetErrorPct * 0.25 + Math.log10(item.calls + 1) * 8;
}

function wrongScore(item: Aggregate) {
  return item.missRate * 100 + item.avgAbsTargetErrorPct * 0.25 + Math.log10(item.calls + 1) * 6;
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

function average(values: number[]) {
  const clean = values.filter((value) => Number.isFinite(value));
  return clean.length ? clean.reduce((sum, value) => sum + value, 0) / clean.length : 0;
}

function averageOrNull(values: number[]) {
  const clean = values.filter(isFiniteNumber);
  return clean.length ? clean.reduce((sum, value) => sum + value, 0) / clean.length : null;
}

function median(values: number[]) {
  const clean = values.filter(isFiniteNumber).sort((a, b) => a - b);
  if (!clean.length) return null;
  const middle = Math.floor(clean.length / 2);
  return clean.length % 2 ? clean[middle] : (clean[middle - 1] + clean[middle]) / 2;
}

function isFiniteNumber(value: number): value is number {
  return Number.isFinite(value);
}

function hashString(value: string) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }
  return hash;
}

const identityTones = [
  "linear-gradient(135deg, #cc9166, #77563e)",
  "linear-gradient(135deg, #acafb9, #5e616e)",
  "linear-gradient(135deg, #e2e3e9, #777a88)",
  "linear-gradient(135deg, #8f9f89, #4d6049)",
  "linear-gradient(135deg, #b39b73, #6f5a3e)",
  "linear-gradient(135deg, #9aa8bd, #4d5665)"
];

function percentile(values: number[], pct: number) {
  const sorted = values.filter((value) => Number.isFinite(value)).sort((a, b) => a - b);
  if (!sorted.length) return 0;
  const index = Math.min(sorted.length - 1, Math.max(0, Math.floor(sorted.length * pct)));
  return sorted[index];
}

function formatPercent(value: number) {
  return new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 0 }).format(value);
}

function formatNumber(value: number) {
  return value.toFixed(1);
}
