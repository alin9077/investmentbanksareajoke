"use client";

import { useState } from "react";
import {
  Brush,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import type { AnalystCall, PricePoint } from "@/lib/data/types";
import { formatMoney } from "@/lib/data/format";

type ZoomKey = "1M" | "3M" | "6M" | "1Y" | "5Y" | "10Y" | "15Y" | "Max";
type MarkerDensity = "compact" | "standard" | "detailed";
export type ChartCall = Pick<
  AnalystCall,
  "callDate" | "callDatePrice" | "priceTarget" | "firm" | "analyst" | "rating" | "action" | "sourceName" | "targetHitWithin12mo" | "tone"
>;

const rangeOptions: Array<{ key: ZoomKey; months?: number; years?: number }> = [
  { key: "1M", months: 1 },
  { key: "3M", months: 3 },
  { key: "6M", months: 6 },
  { key: "1Y", years: 1 },
  { key: "5Y", years: 5 },
  { key: "10Y", years: 10 },
  { key: "15Y", years: 15 },
  { key: "Max" }
];

export function StockPriceChart({ prices, calls }: { prices: PricePoint[]; calls: ChartCall[] }) {
  const [selectedRange, setSelectedRange] = useState<ZoomKey>("Max");
  const range = rangeOptions.find((option) => option.key === selectedRange);
  const latestDataDate = prices.at(-1)?.date;
  const rangeStartDate = latestDataDate ? getRangeStartDate(latestDataDate, range) : undefined;
  const visiblePrices = rangeStartDate ? prices.filter((price) => price.date >= rangeStartDate) : prices;
  const firstVisibleDate = visiblePrices[0]?.date ?? prices[0]?.date;
  const lastVisibleDate = visiblePrices.at(-1)?.date ?? prices.at(-1)?.date;
  const visibleCalls = calls
    .filter((call) => (!firstVisibleDate || call.callDate >= firstVisibleDate) && (!lastVisibleDate || call.callDate <= lastVisibleDate))
    .sort((a, b) => a.callDate.localeCompare(b.callDate));
  const chartData = visiblePrices.map((price) => ({
    ...price,
    ts: toTimestamp(price.date)
  }));
  const markerData = visibleCalls
    .filter((call) => call.callDatePrice && call.priceTarget)
    .map((call) => ({
      ts: toTimestamp(call.callDate),
      date: call.callDate,
      callDatePrice: call.callDatePrice,
      target: call.priceTarget,
      firm: call.firm,
      analyst: call.analyst,
      rating: call.rating,
      action: call.action,
      sourceName: call.sourceName,
      hit: call.targetHitWithin12mo,
      tone: call.tone
    }));
  const latestPrice = visiblePrices.at(-1)?.close;
  const latestDate = visiblePrices.at(-1)?.date;
  const currency = visiblePrices.at(-1)?.currency ?? "USD";
  const yDomain = getPriceDomain([
    ...chartData.map((price) => price.close),
    ...markerData.map((call) => call.target)
  ]);
  const xTicks = getTimeTicks(chartData, selectedRange);
  const markerDensity = getMarkerDensity(markerData.length, selectedRange);
  const selectedRangeIndex = rangeOptions.findIndex((option) => option.key === selectedRange);
  const canZoomIn = selectedRangeIndex > 0;
  const canZoomOut = selectedRangeIndex >= 0 && selectedRangeIndex < rangeOptions.length - 1;

  return (
    <div className="rounded-[10px] border border-line bg-charcoal p-5">
      <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-medium uppercase text-stone">Interactive price timeline</p>
          <h3 className="mt-1 text-2xl font-semibold text-white">Stock price and analyst targets</h3>
        </div>
        <div className="flex flex-col gap-3 md:items-end">
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => canZoomIn && setSelectedRange(rangeOptions[selectedRangeIndex - 1].key)}
              disabled={!canZoomIn}
              className="h-9 rounded-[6px] border border-line px-3 text-xs font-semibold text-silver transition hover:border-accent hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              Zoom in
            </button>
            <button
              type="button"
              onClick={() => canZoomOut && setSelectedRange(rangeOptions[selectedRangeIndex + 1].key)}
              disabled={!canZoomOut}
              className="h-9 rounded-[6px] border border-line px-3 text-xs font-semibold text-silver transition hover:border-accent hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              Zoom out
            </button>
          </div>
          <div className="flex flex-wrap justify-end rounded-[8px] border border-line bg-obsidian p-1">
            {rangeOptions.map((option) => (
              <button
                key={option.key}
                type="button"
                onClick={() => setSelectedRange(option.key)}
                className={`min-w-12 rounded-[6px] px-3 py-1.5 text-xs font-semibold transition ${
                  selectedRange === option.key ? "bg-accent text-obsidian" : "text-silver hover:bg-pewter hover:text-white"
                }`}
                aria-pressed={selectedRange === option.key}
              >
                {option.key}
              </button>
            ))}
          </div>
          <div className="text-sm text-silver">
            {markerData.length.toLocaleString()} target markers
            {latestPrice ? <span className="ml-3 text-white">{formatMoney(latestPrice, currency)} latest close</span> : null}
          </div>
        </div>
      </div>
      <div className="h-[620px]">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={chartData} margin={{ top: 16, right: 24, bottom: 24, left: 0 }}>
          <CartesianGrid stroke="#1c1d22" vertical={false} />
          <XAxis
            dataKey="ts"
            type="number"
            scale="time"
            domain={["dataMin", "dataMax"]}
            tick={{ fontSize: 12, fill: "#777a88" }}
            axisLine={{ stroke: "#1c1d22" }}
            tickLine={false}
            minTickGap={38}
            tickMargin={10}
            ticks={xTicks}
            tickFormatter={(value) => formatDateTick(value, selectedRange)}
          />
          <YAxis
            tick={{ fontSize: 12, fill: "#777a88" }}
            axisLine={false}
            tickLine={false}
            width={72}
            domain={yDomain}
            tickFormatter={(value) => formatAxisMoney(Number(value), currency)}
          />
          <Tooltip content={<TimelineTooltip currency={currency} />} cursor={{ stroke: "#5e616e", strokeWidth: 1 }} />
          <Line type="monotone" dataKey="close" stroke="#ffffff" strokeWidth={1.6} dot={false} activeDot={{ r: 4, fill: "#ffffff" }} isAnimationActive={false} />
          {latestPrice ? <ReferenceLine y={latestPrice} stroke="#cc9166" strokeDasharray="4 6" strokeOpacity={0.45} label={{ value: latestDate, fill: "#777a88", fontSize: 11 }} /> : null}
          <Scatter
            name="Analyst targets"
            data={markerData}
            dataKey="target"
            fill="#cc9166"
            shape={(props: any) => <CallMarker {...props} density={markerDensity} />}
            isAnimationActive={false}
          />
          <Brush
            dataKey="date"
            height={28}
            travellerWidth={10}
            stroke="#cc9166"
            fill="#09090b"
            tickFormatter={() => ""}
          />
        </ComposedChart>
      </ResponsiveContainer>
      </div>
    </div>
  );
}

function toTimestamp(dateKey: string) {
  return new Date(`${dateKey}T00:00:00.000Z`).getTime();
}

function formatDateTick(value: number | string, range: ZoomKey) {
  const date = new Date(Number(value));
  if (Number.isNaN(date.getTime())) return String(value);
  const month = date.toLocaleString("en-US", { month: "short", timeZone: "UTC" });
  if (range === "1M") return `${month} ${date.getUTCDate()}`;
  if (range === "3M" || range === "6M" || range === "1Y") return `${month} '${String(date.getUTCFullYear()).slice(2)}`;
  return String(date.getUTCFullYear());
}

function getTimeTicks(data: Array<{ ts: number }>, range: ZoomKey) {
  const start = data[0]?.ts;
  const end = data.at(-1)?.ts;
  if (!start || !end || start >= end) return [];

  if (range === "1M") return buildDayTicks(start, end, 7);
  if (range === "3M") return buildMonthTicks(start, end, 1);
  if (range === "6M") return buildMonthTicks(start, end, 1);
  if (range === "1Y") return buildMonthTicks(start, end, 2);
  if (range === "5Y") return buildYearTicks(start, end, 1);
  return buildYearTicks(start, end, 2);
}

function buildDayTicks(start: number, end: number, stepDays: number) {
  const ticks: number[] = [];
  const date = new Date(start);
  date.setUTCHours(0, 0, 0, 0);
  while (date.getTime() <= end) {
    if (date.getTime() >= start) ticks.push(date.getTime());
    date.setUTCDate(date.getUTCDate() + stepDays);
  }
  return withEndTick(ticks, end);
}

function buildMonthTicks(start: number, end: number, stepMonths: number) {
  const ticks: number[] = [];
  const date = new Date(start);
  date.setUTCDate(1);
  date.setUTCHours(0, 0, 0, 0);
  if (date.getTime() < start) date.setUTCMonth(date.getUTCMonth() + 1);
  while (date.getTime() <= end) {
    ticks.push(date.getTime());
    date.setUTCMonth(date.getUTCMonth() + stepMonths);
  }
  return withEndTick(ticks, end);
}

function buildYearTicks(start: number, end: number, stepYears: number) {
  const ticks: number[] = [];
  const date = new Date(start);
  date.setUTCMonth(0, 1);
  date.setUTCHours(0, 0, 0, 0);
  if (date.getTime() < start) date.setUTCFullYear(date.getUTCFullYear() + 1);
  while (date.getTime() <= end) {
    ticks.push(date.getTime());
    date.setUTCFullYear(date.getUTCFullYear() + stepYears);
  }
  return withEndTick(ticks, end);
}

function withEndTick(ticks: number[], end: number) {
  if (!ticks.length) return [end];
  const last = ticks[ticks.length - 1];
  if (Math.abs(end - last) > 14 * 24 * 60 * 60 * 1000) return [...ticks, end];
  return ticks;
}

function getMarkerDensity(markerCount: number, range: ZoomKey): MarkerDensity {
  if (markerCount > 700 || range === "10Y" || range === "15Y" || range === "Max") return "compact";
  if (markerCount > 220 || range === "5Y") return "standard";
  return "detailed";
}

function getPriceDomain(values: Array<number | undefined>): [number, number] {
  const numericValues = values.filter((value): value is number => typeof value === "number" && Number.isFinite(value));
  if (!numericValues.length) return [0, 100];

  const min = Math.min(...numericValues);
  const max = Math.max(...numericValues);
  const padding = Math.max(10, (max - min) * 0.05);

  return [Math.max(0, min - padding), max + padding];
}

function getRangeStartDate(dateKey: string, range?: { months?: number; years?: number }) {
  if (!range?.months && !range?.years) return undefined;
  const date = new Date(`${dateKey}T00:00:00.000Z`);
  if (range.months) date.setUTCMonth(date.getUTCMonth() - range.months);
  if (range.years) date.setUTCFullYear(date.getUTCFullYear() - range.years);
  return date.toISOString().slice(0, 10);
}

function CallMarker(props: any) {
  const { cx, cy, payload, density = "detailed" } = props;
  const radius = density === "compact" ? 2.4 : density === "standard" ? 3.4 : 4.5;
  const opacity = density === "compact" ? 0.62 : density === "standard" ? 0.78 : 0.92;
  const strokeWidth = density === "compact" ? 0 : density === "standard" ? 0.8 : 1.2;
  const fill = payload?.tone === "bearish" ? "#777a88" : payload?.tone === "neutral" ? "#acafb9" : "#cc9166";
  return <circle cx={cx} cy={cy} r={radius} fill={fill} stroke="#ffffff" strokeWidth={strokeWidth} opacity={opacity} />;
}

function TimelineTooltip({ active, payload, label, currency }: any) {
  if (!active || !payload?.length) return null;
  const callPayload = payload.find((item: any) => item?.payload?.firm)?.payload;
  const pricePayload = payload.find((item: any) => item?.dataKey === "close" && !item?.payload?.firm)?.value;
  const displayDate = callPayload?.date ?? formatDateTick(label, "1M");
  const displayPrice = callPayload?.target ?? pricePayload;
  const displayPriceLabel = callPayload ? "Target" : "Close";

  return (
    <div className="min-w-64 rounded-[10px] border border-line bg-obsidian p-4 text-sm text-frost">
      <div className="text-xs uppercase text-stone">{displayDate}</div>
      {displayPrice !== undefined && displayPrice !== null ? (
        <>
          <div className="mt-1 text-lg font-semibold text-white">{formatMoney(Number(displayPrice), currency)}</div>
          <div className="text-xs text-stone">{displayPriceLabel}</div>
        </>
      ) : null}
      {callPayload ? (
        <div className="mt-3 border-t border-line pt-3">
          <div className="font-semibold text-white">{callPayload.firm}</div>
          <div className="mt-1 text-silver">{callPayload.analyst}</div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div>
              <div className="text-xs text-stone">Rating</div>
              <div className="text-white">{callPayload.rating || "n/a"}</div>
            </div>
            <div>
              <div className="text-xs text-stone">Call-date close</div>
              <div className="text-white">{formatMoney(Number(callPayload.callDatePrice), currency)}</div>
            </div>
          </div>
          <div className="mt-3 text-xs text-silver">{callPayload.action || "Call"} · {callPayload.sourceName}</div>
        </div>
      ) : null}
    </div>
  );
}

function formatAxisMoney(value: number, currency: string) {
  if (currency === "KRW") return `₩${Math.round(value).toLocaleString()}`;
  if (value >= 1000) return `${currency} ${Math.round(value).toLocaleString()}`;
  return formatMoney(value, currency).replace(".00", "");
}
