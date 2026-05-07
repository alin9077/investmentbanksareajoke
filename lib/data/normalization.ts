import type { AnalystCall, RatingTone } from "./types";
import type { CollectedCall } from "@/lib/collectors/types";

export function normalizeCollectedCall(row: CollectedCall, company = row.ticker): AnalystCall {
  return {
    id: stableCallId(row),
    ticker: row.ticker.toUpperCase(),
    company,
    callDate: row.callDate,
    analyst: row.analyst?.trim() || "Unknown analyst",
    firm: row.firm?.trim() || "Unknown firm",
    action: row.action?.trim() || "Unknown action",
    rating: row.rating?.trim() || "Unknown rating",
    priorRating: row.priorRating,
    tone: inferTone(row.rating),
    priceTarget: row.priceTarget,
    priorPriceTarget: row.priorPriceTarget,
    sourceName: row.sourceName,
    sourceUrl: row.sourceUrl,
    reviewStatus: row.confidence >= 0.7 ? "needs_quote_review" : "draft",
    rationale: row.rawText
  };
}

export function stableCallId(row: CollectedCall): string {
  return [
    row.ticker,
    row.callDate,
    row.analyst ?? "unknown-analyst",
    row.firm ?? "unknown-firm",
    row.rating ?? "unknown-rating",
    row.priceTarget ?? "no-target"
  ]
    .join("-")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function inferTone(rating?: string): RatingTone {
  const value = rating?.toLowerCase() ?? "";
  if (/(buy|outperform|overweight|strong buy|positive)/.test(value)) return "bullish";
  if (/(sell|underperform|underweight|negative|reduce)/.test(value)) return "bearish";
  if (/(hold|neutral|market perform|equal weight)/.test(value)) return "neutral";
  return "unknown";
}
