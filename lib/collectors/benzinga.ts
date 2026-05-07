import type { AnalystCollector, CollectedCall, CollectorResult } from "./types";

type BenzingaRating = {
  action_company?: string;
  action_pt?: string;
  adjusted_pt_current?: string;
  adjusted_pt_prior?: string;
  analyst?: string;
  analyst_name?: string;
  currency?: string;
  date?: string;
  id?: string;
  pt_current?: string;
  pt_prior?: string;
  rating_current?: string;
  rating_prior?: string;
  ticker?: string;
  time?: string;
  url?: string;
  url_calendar?: string;
};

const lookbackYears = Number(process.env.BENZINGA_LOOKBACK_YEARS ?? 15);
const pageSize = Number(process.env.BENZINGA_PAGE_SIZE ?? 1000);

export const benzingaCollector: AnalystCollector = {
  sourceName: "Benzinga",

  buildUrl(ticker: string) {
    return `https://www.benzinga.com/quote/${ticker.toUpperCase()}/analyst-ratings`;
  },

  async collect(ticker: string): Promise<CollectorResult> {
    const sourceUrl = this.buildUrl(ticker);
    const window = buildLookbackWindow();
    const initial = await fetchBenzingaRatings(ticker, window.start, window.end);
    if (initial.warnings.length) return emptyResult(this.sourceName, ticker, sourceUrl, initial.warnings);

    const payload =
      initial.items.length >= pageSize ? await fetchBenzingaRatingsByYear(ticker, window.start, window.end) : initial.items;
    const rows = dedupeRows(payload.flatMap((item) => normalizeBenzingaRating(ticker, sourceUrl, item)));
    const warnings = rows.length ? [] : ["No Benzinga analyst ratings returned for requested lookback window."];

    return {
      sourceName: this.sourceName,
      ticker,
      sourceUrl,
      collectedAt: new Date().toISOString(),
      rows,
      warnings
    };
  }
};

async function fetchBenzingaRatingsByYear(ticker: string, start: Date, end: Date) {
  const items: BenzingaRating[] = [];
  const firstYear = start.getUTCFullYear();
  const lastYear = end.getUTCFullYear();

  for (let year = firstYear; year <= lastYear; year += 1) {
    const windowStart = new Date(Date.UTC(year, 0, 1));
    const windowEnd = new Date(Date.UTC(year, 11, 31));
    const result = await fetchBenzingaRatings(
      ticker,
      windowStart < start ? start : windowStart,
      windowEnd > end ? end : windowEnd
    );
    items.push(...result.items);
  }

  return items;
}

async function fetchBenzingaRatings(ticker: string, start: Date, end: Date) {
  const endpoint = buildBenzingaCalendarUrl(ticker, start, end);
  const response = await fetch(endpoint, {
    headers: { "user-agent": "Mozilla/5.0 investmentbanksareajoke local research dashboard" }
  });

  if (!response.ok) {
    return { items: [] as BenzingaRating[], warnings: [`HTTP ${response.status} from ${endpoint}`] };
  }

  const payload = (await response.json()) as unknown;
  if (!Array.isArray(payload)) {
    return { items: [] as BenzingaRating[], warnings: ["Benzinga ratings response was not an array."] };
  }

  return { items: payload as BenzingaRating[], warnings: [] as string[] };
}

function buildLookbackWindow() {
  const end = new Date();
  const start = new Date(Date.UTC(end.getUTCFullYear() - lookbackYears, end.getUTCMonth(), end.getUTCDate()));
  return { start, end };
}

function buildBenzingaCalendarUrl(ticker: string, start: Date, end: Date) {
  const params = new URLSearchParams({
    fields: "*,ratings_accuracy.smart_score,ratings_accuracy.overall_success_rate,ratings_accuracy.total_ratings",
    pageSize: String(pageSize),
    "parameters[tickers]": ticker.toUpperCase(),
    "parameters[date_from]": start.toISOString().slice(0, 10),
    "parameters[date_to]": end.toISOString().slice(0, 10)
  });

  return `https://www.benzinga.com/api-next/calendar/ratings?${params.toString()}`;
}

function dedupeRows(rows: CollectedCall[]) {
  return Array.from(
    new Map(
      rows.map((row) => [
        [row.callDate, row.analyst, row.firm, row.action, row.rating, row.priceTarget, row.priorPriceTarget].join("|"),
        row
      ])
    ).values()
  ).sort((a, b) => b.callDate.localeCompare(a.callDate));
}

function normalizeBenzingaRating(ticker: string, sourceUrl: string, item: BenzingaRating): CollectedCall[] {
  if (!item.date) return [];

  return [
    {
      ticker,
      callDate: item.date,
      analyst: cleanText(item.analyst_name) || undefined,
      firm: cleanText(item.analyst) || "Unknown firm",
      action: cleanText(item.action_company) || cleanText(item.action_pt) || undefined,
      rating: cleanText(item.rating_current) || undefined,
      priorRating: cleanText(item.rating_prior) || undefined,
      priorPriceTarget: parsePrice(item.adjusted_pt_prior ?? item.pt_prior),
      priceTarget: parsePrice(item.adjusted_pt_current ?? item.pt_current),
      sourceName: "Benzinga",
      sourceUrl: item.url_calendar || item.url || sourceUrl,
      rawText: JSON.stringify(item),
      confidence: 0.85
    }
  ];
}

function parsePrice(value?: string) {
  if (!value) return undefined;
  const number = Number(value.replace(/[$,\s]/g, ""));
  return Number.isFinite(number) ? number : undefined;
}

function cleanText(value?: string) {
  return value?.replace(/\s+/g, " ").trim() ?? "";
}

function emptyResult(sourceName: string, ticker: string, sourceUrl: string, warnings: string[]): CollectorResult {
  return { sourceName, ticker, sourceUrl, collectedAt: new Date().toISOString(), rows: [], warnings };
}
