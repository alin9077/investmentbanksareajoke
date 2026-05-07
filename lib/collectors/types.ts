import { z } from "zod";

export const collectedCallSchema = z.object({
  ticker: z.string().min(1),
  callDate: z.string().min(1),
  analyst: z.string().optional(),
  firm: z.string().optional(),
  action: z.string().optional(),
  rating: z.string().optional(),
  priorRating: z.string().optional(),
  priceTarget: z.number().optional(),
  priorPriceTarget: z.number().optional(),
  sourceUrl: z.string().url(),
  sourceName: z.string().min(1),
  rawText: z.string().optional(),
  confidence: z.number().min(0).max(1).default(0.5)
});

export type CollectedCall = z.infer<typeof collectedCallSchema>;

export type CollectorResult = {
  sourceName: string;
  ticker: string;
  sourceUrl: string;
  collectedAt: string;
  rows: CollectedCall[];
  warnings: string[];
};

export type AnalystCollector = {
  sourceName: string;
  buildUrl(ticker: string): string;
  collect(ticker: string): Promise<CollectorResult>;
};

export function parseMoney(value: string): number | undefined {
  const cleaned = value.replace(/[$,\s]/g, "");
  const match = cleaned.match(/-?\d+(\.\d+)?/);
  return match ? Number(match[0]) : undefined;
}
