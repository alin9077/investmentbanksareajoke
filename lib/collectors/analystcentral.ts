import type { AnalystCollector, CollectorResult } from "./types";

export const analystCentralCollector: AnalystCollector = {
  sourceName: "AnalystCentral",

  buildUrl() {
    return "https://analystcentral.com/about-us/";
  },

  async collect(ticker: string): Promise<CollectorResult> {
    return {
      sourceName: this.sourceName,
      ticker,
      sourceUrl: this.buildUrl(ticker),
      collectedAt: new Date().toISOString(),
      rows: [],
      warnings: [
        "AnalystCentral is configured as a source candidate. Its CSV/download terms and file URL need review before automated ingestion is enabled."
      ]
    };
  }
};
