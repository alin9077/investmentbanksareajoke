import type { AnalystCollector, CollectedCall, CollectorResult } from "./types";

type YahooAuth = {
  cookie: string;
  crumb: string;
};

type YahooQuoteSummaryResponse = {
  quoteSummary?: {
    result?: Array<{
      upgradeDowngradeHistory?: {
        history?: YahooHistoryRow[];
      };
    }>;
    error?: { description?: string };
  };
  finance?: { error?: { description?: string } };
};

type YahooHistoryRow = {
  action?: string;
  currentPriceTarget?: number;
  epochGradeDate?: number;
  firm?: string;
  fromGrade?: string;
  priceTargetAction?: string;
  priorPriceTarget?: number;
  toGrade?: string;
};

let yahooAuthPromise: Promise<YahooAuth | null> | null = null;

export const yahooAnalystCollector: AnalystCollector = {
  sourceName: "YahooFinance",

  buildUrl(ticker: string) {
    return `https://finance.yahoo.com/quote/${encodeURIComponent(ticker)}/analysis/`;
  },

  async collect(ticker: string): Promise<CollectorResult> {
    const sourceUrl = this.buildUrl(ticker);
    const auth = await getYahooAuth();
    if (!auth) {
      return emptyResult(this.sourceName, ticker, sourceUrl, ["Yahoo crumb/cookie authorization failed."]);
    }

    const endpoint = buildYahooQuoteSummaryUrl(ticker, auth.crumb);
    const response = await fetch(endpoint, {
      headers: {
        cookie: auth.cookie,
        "user-agent": "Mozilla/5.0 investmentbanksareajoke local research dashboard"
      }
    });

    if (!response.ok) {
      return emptyResult(this.sourceName, ticker, sourceUrl, [`HTTP ${response.status} from ${endpoint}`]);
    }

    const payload = (await response.json()) as YahooQuoteSummaryResponse;
    const error = payload.quoteSummary?.error?.description ?? payload.finance?.error?.description;
    if (error) return emptyResult(this.sourceName, ticker, sourceUrl, [error]);

    const rows =
      payload.quoteSummary?.result?.[0]?.upgradeDowngradeHistory?.history?.flatMap((row) =>
        normalizeYahooHistoryRow(ticker, sourceUrl, row)
      ) ?? [];
    const warnings = rows.length ? [] : ["No Yahoo upgrade/downgrade history returned."];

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

async function getYahooAuth() {
  yahooAuthPromise ??= fetchYahooAuth();
  return yahooAuthPromise;
}

async function fetchYahooAuth(): Promise<YahooAuth | null> {
  const cookieResponse = await fetch("https://fc.yahoo.com", {
    headers: { "user-agent": "Mozilla/5.0 investmentbanksareajoke local research dashboard" }
  });
  const cookie = readSetCookie(cookieResponse.headers);
  if (!cookie) return null;

  const crumbResponse = await fetch("https://query1.finance.yahoo.com/v1/test/getcrumb", {
    headers: {
      cookie,
      "user-agent": "Mozilla/5.0 investmentbanksareajoke local research dashboard"
    }
  });
  if (!crumbResponse.ok) return null;

  const crumb = (await crumbResponse.text()).trim();
  if (!crumb || crumb.startsWith("{")) return null;
  return { cookie, crumb };
}

function readSetCookie(headers: Headers) {
  const getSetCookie = (headers as Headers & { getSetCookie?: () => string[] }).getSetCookie;
  if (getSetCookie) return getSetCookie.call(headers).join("; ");
  return headers.get("set-cookie") ?? "";
}

function buildYahooQuoteSummaryUrl(ticker: string, crumb: string) {
  const params = new URLSearchParams({
    modules: "upgradeDowngradeHistory",
    crumb
  });
  return `https://query1.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(ticker)}?${params.toString()}`;
}

function normalizeYahooHistoryRow(ticker: string, sourceUrl: string, row: YahooHistoryRow): CollectedCall[] {
  if (!row.epochGradeDate || !row.firm) return [];
  const action = normalizeAction(row.action);
  const priceTargetAction = cleanText(row.priceTargetAction);

  return [
    {
      ticker,
      callDate: new Date(row.epochGradeDate * 1000).toISOString().slice(0, 10),
      firm: cleanText(row.firm) || "Unknown firm",
      action: action || priceTargetAction || undefined,
      rating: cleanText(row.toGrade) || undefined,
      priorRating: cleanText(row.fromGrade) || undefined,
      priorPriceTarget: nonZero(row.priorPriceTarget),
      priceTarget: nonZero(row.currentPriceTarget),
      sourceName: "YahooFinance",
      sourceUrl,
      rawText: JSON.stringify(row),
      confidence: 0.78
    }
  ];
}

function normalizeAction(value?: string) {
  const normalized = cleanText(value).toLowerCase();
  if (normalized === "up") return "Upgrades";
  if (normalized === "down") return "Downgrades";
  if (normalized === "init") return "Initiates Coverage On";
  if (normalized === "reit") return "Reiterates";
  if (normalized === "main") return "Maintains";
  return cleanText(value);
}

function nonZero(value?: number) {
  return value && Number.isFinite(value) ? value : undefined;
}

function cleanText(value?: string) {
  return value?.replace(/\s+/g, " ").trim() ?? "";
}

function emptyResult(sourceName: string, ticker: string, sourceUrl: string, warnings: string[]): CollectorResult {
  return { sourceName, ticker, sourceUrl, collectedAt: new Date().toISOString(), rows: [], warnings };
}
