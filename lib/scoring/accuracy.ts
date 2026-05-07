import type { AccuracyResult, AnalystCall, PricePoint } from "@/lib/data/types";
import { getPriceOnOrAfter } from "@/lib/data/prices";

export function scoreAnalystCall(call: AnalystCall, prices: PricePoint[]): AccuracyResult {
  const callPrice = getPriceOnOrAfter(prices, call.callDate);

  if (!callPrice || !call.priceTarget) {
    return emptyScore(callPrice?.close ?? 0);
  }

  const endDate = new Date(`${call.callDate}T00:00:00.000Z`);
  endDate.setUTCFullYear(endDate.getUTCFullYear() + 1);
  const endDateKey = endDate.toISOString().slice(0, 10);
  const window = prices.filter((point) => point.date >= call.callDate && point.date <= endDateKey);

  if (window.length === 0) {
    return emptyScore(callPrice.close);
  }

  const closes = window.map((point) => point.close);
  const maxPrice12mo = Math.max(...closes);
  const minPrice12mo = Math.min(...closes);
  const endingPrice12mo = window[window.length - 1]?.close ?? null;
  const targetErrorPct = endingPrice12mo === null ? null : ((endingPrice12mo - call.priceTarget) / call.priceTarget) * 100;
  const returnPct = endingPrice12mo === null ? null : ((endingPrice12mo - callPrice.close) / callPrice.close) * 100;

  let targetHitWithin12mo: boolean | null = null;
  if (call.tone === "bullish") targetHitWithin12mo = maxPrice12mo >= call.priceTarget;
  if (call.tone === "bearish") targetHitWithin12mo = minPrice12mo <= call.priceTarget;

  return {
    callDatePrice: callPrice.close,
    targetHitWithin12mo,
    maxPrice12mo,
    minPrice12mo,
    endingPrice12mo,
    targetErrorPct: round(targetErrorPct),
    returnPct: round(returnPct)
  };
}

function emptyScore(callDatePrice: number): AccuracyResult {
  return {
    callDatePrice,
    targetHitWithin12mo: null,
    maxPrice12mo: null,
    minPrice12mo: null,
    endingPrice12mo: null,
    targetErrorPct: null,
    returnPct: null
  };
}

function round(value: number | null): number | null {
  return value === null ? null : Number(value.toFixed(2));
}
