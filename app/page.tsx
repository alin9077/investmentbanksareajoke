import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { MetricCard } from "@/components/MetricCard";
import { getStaticStats, getStaticStocks } from "@/lib/data/static-site";

export default function HomePage() {
  const stats = getStaticStats();
  const stocks = getStaticStocks();

  return (
    <div className="space-y-6">
      <section className="rounded-[10px] border border-line bg-charcoal p-8">
        <p className="text-sm font-medium uppercase text-accent">Top-100 analyst ledger</p>
        <h2 className="mt-3 font-serif text-5xl font-medium text-white">Top 100 stocks</h2>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <MetricCard label="Stocks" value={stats.stockCount} detail="Top-100 universe" />
        <MetricCard label="Analyst calls" value={stats.callCount} detail="Normalized records" />
        <MetricCard label="Hit rate" value={`${stats.hitRate}%`} detail="Scored bullish and bearish targets" />
      </section>

      <section className="rounded-[10px] border border-line bg-charcoal p-5">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-accent" />
          <h3 className="font-semibold text-white">Top-100 universe</h3>
        </div>
        <div className="mt-4 grid gap-2 sm:grid-cols-2 md:grid-cols-4 xl:grid-cols-5">
          {stocks.map((stock) => (
            <Link key={stock.ticker} href={`/stocks/${stock.ticker}`} className="rounded-[10px] border border-line bg-pewter px-3 py-2 text-sm hover:border-accent">
              <div className="font-semibold text-white">{stock.ticker}</div>
              <div className="truncate text-xs text-stone">{stock.name}</div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
