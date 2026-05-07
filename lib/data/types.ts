export type ReviewStatus = "draft" | "needs_source" | "needs_quote_review" | "verified" | "excluded";
export type RatingTone = "bullish" | "neutral" | "bearish" | "unknown";

export type AnalystCall = {
  id: string;
  ticker: string;
  company: string;
  callDate: string;
  analyst: string;
  firm: string;
  action: string;
  rating: string;
  priorRating?: string;
  tone: RatingTone;
  priceTarget?: number;
  priorPriceTarget?: number;
  callDatePrice?: number;
  targetHitWithin12mo?: boolean | null;
  targetErrorPct?: number | null;
  returnPct?: number | null;
  sourceName: string;
  sourceUrl: string;
  reviewStatus: ReviewStatus;
  quote?: string;
  rationale?: string;
};

export type PricePoint = {
  date: string;
  close: number;
  currency?: string;
  sourceSymbol?: string;
};

export type AccuracyResult = {
  callDatePrice: number;
  targetHitWithin12mo: boolean | null;
  maxPrice12mo: number | null;
  minPrice12mo: number | null;
  endingPrice12mo: number | null;
  targetErrorPct: number | null;
  returnPct: number | null;
};

export type SourceCandidate = {
  name: string;
  type: "free-public" | "low-cost-api" | "paid-api";
  status: "ready" | "needs-review" | "optional";
  coverage: string;
  notes: string;
  url: string;
};
