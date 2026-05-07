import { analystCentralCollector } from "./analystcentral";
import { benzingaCollector } from "./benzinga";
import { marketBeatCollector } from "./marketbeat";
import { stockAnalysisCollector } from "./stockanalysis";
import { yahooAnalystCollector } from "./yahoo-analyst";

export const collectors = [stockAnalysisCollector, marketBeatCollector, benzingaCollector, yahooAnalystCollector, analystCentralCollector];

export function getCollector(sourceName: string) {
  return collectors.find((collector) => collector.sourceName.toLowerCase() === sourceName.toLowerCase());
}
