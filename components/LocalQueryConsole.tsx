"use client";

import { useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import type { HallOfFameItem, LocalQueryResult } from "@/lib/intelligence/local-model";

const presets = [
  "Who has been the most right?",
  "Who has been the most wrong?",
  "Worst investment bank of all time",
  "Best analyst on AI stocks",
  "Worst Magnificent 7 calls"
];

export function LocalQueryConsole({ initialItems, initialResult }: { initialItems: HallOfFameItem[]; initialResult?: LocalQueryResult }) {
  const isStaticExport = process.env.NEXT_PUBLIC_STATIC_EXPORT === "true";
  const [query, setQuery] = useState(initialResult?.query ?? "");
  const [answer, setAnswer] = useState<LocalQueryResult>(
    initialResult ?? {
      query: "",
      answer: isStaticExport
        ? "This public Pages build shows the seed ledger. Clone and run locally with a database to query the full local model."
        : "Ask a question about analysts, firms, stocks, targets, misses, or the Hall of Fame.",
      modelTrace: isStaticExport ? "Static GitHub Pages demo." : "Local model is ready.",
      items: initialItems.slice(0, 4)
    }
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function runQuery(nextQuery = query) {
    const trimmedQuery = nextQuery.trim();
    if (isStaticExport) {
      setQuery(trimmedQuery);
      setAnswer({
        query: trimmedQuery,
        answer: "Interactive local-model queries need the Next API route, which GitHub Pages cannot run. The static tables below still show the checked-in seed analysis.",
        modelTrace: "Static GitHub Pages demo.",
        items: initialItems.slice(0, 4)
      });
      return;
    }
    setLoading(true);
    setError(null);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch("/api/intelligence/query", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query: trimmedQuery }),
        signal: controller.signal
      });
      if (!response.ok) {
        throw new Error(`Query failed with HTTP ${response.status}`);
      }
      const result = (await response.json()) as LocalQueryResult;
      setAnswer(result);
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === "AbortError") {
        window.location.href = `/intelligence?query=${encodeURIComponent(trimmedQuery)}`;
        return;
      }
      setError(caught instanceof Error ? caught.message : "Query failed");
    } finally {
      window.clearTimeout(timeout);
      setLoading(false);
    }
  }

  return (
    <section className="rounded-[10px] border border-line bg-charcoal p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <p className="text-xs font-medium uppercase text-accent">Local model</p>
          <h2 className="mt-2 font-serif text-4xl font-medium text-white">Ask the analyst ledger</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-silver">
            {isStaticExport
              ? "Public static demo backed by checked-in seed data."
              : "Runs locally against the scored Prisma dataset. No external model call is required."}
          </p>
        </div>
        <div className="rounded-full border border-frost px-3 py-1 text-xs text-frost">deterministic</div>
      </div>

      <form
        action="/intelligence"
        className="mt-5 flex flex-col gap-3 md:flex-row"
        method="get"
        onSubmit={(event) => {
          event.preventDefault();
          void runQuery();
        }}
      >
        <div className="flex min-h-11 flex-1 items-center gap-3 rounded-full border border-frost px-4">
          <Search className="h-4 w-4 text-silver" />
          <input
            name="query"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="h-10 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-ash"
            placeholder="Ask: who has been the most wrong?"
          />
        </div>
        <button type="submit" className="h-11 rounded-full bg-white px-7 text-sm font-medium text-charcoal disabled:opacity-60" disabled={loading}>
          {loading ? "Running" : "Ask"}
        </button>
      </form>

      <div className="mt-3 flex flex-wrap gap-2">
        {presets.map((preset) => (
          <Link
            key={preset}
            href={`/intelligence?query=${encodeURIComponent(preset)}`}
            className="rounded-full border border-line bg-pewter px-3 py-1 text-xs text-frost hover:border-accent"
            onClick={() => {
              setQuery(preset);
              void runQuery(preset);
            }}
          >
            {preset}
          </Link>
        ))}
      </div>

      <div className="mt-5 rounded-[10px] border border-line bg-obsidian p-4">
        <div className="text-xs font-medium uppercase text-stone">{error ? "Query error" : answer.modelTrace}</div>
        <div className="mt-2 text-lg font-semibold text-white">{error ?? answer.answer}</div>
      </div>

      <div className="mt-5 overflow-x-auto rounded-[8px] border border-line">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-obsidian text-xs uppercase text-stone">
            <tr>
              <th className="px-4 py-3 font-medium">Rank</th>
              <th className="px-4 py-3 font-medium">Cut</th>
              <th className="px-4 py-3 font-medium">Answer</th>
              <th className="px-4 py-3 font-medium">Confidence</th>
            </tr>
          </thead>
          <tbody>
            {answer.items.slice(0, 6).map((item) => (
              <tr key={item.rank} className="border-t border-line">
                <td className="px-4 py-3 text-stone">{item.rank}</td>
                <td className="px-4 py-3 font-medium text-white">{item.title}</td>
                <td className="px-4 py-3 text-silver">{item.answer}</td>
                <td className="px-4 py-3 text-accent">{item.confidence}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
