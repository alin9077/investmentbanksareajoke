import Link from "next/link";
import type { HallOfFameItem } from "@/lib/intelligence/local-model";

export function InsightCard({ item, compact = false }: { item: HallOfFameItem; compact?: boolean }) {
  return (
    <article className="rounded-[10px] border border-line bg-charcoal p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-xs font-medium uppercase text-accent">#{item.rank} · {item.category}</div>
          <h3 className="mt-2 text-xl font-semibold text-white">{item.title}</h3>
        </div>
        <div className="rounded-full border border-line px-3 py-1 text-xs text-silver">{item.confidence}</div>
      </div>
      <p className="mt-3 text-sm leading-6 text-frost">{item.answer}</p>
      {!compact ? <p className="mt-2 text-xs leading-5 text-stone">{item.whyItMatters}</p> : null}
      <div className="mt-4 space-y-2">
        {item.rows.slice(0, compact ? 2 : 3).map((row, index) => {
          const content = (
            <div className="rounded-[10px] border border-line bg-pewter p-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-sm font-medium text-white">{index + 1}. {row.label}</div>
                  <div className="mt-1 text-xs text-stone">{row.sublabel}</div>
                </div>
                <div className="text-right text-sm font-semibold text-accent">{row.metric}</div>
              </div>
              <div className="mt-2 text-xs leading-5 text-silver">{row.detail}</div>
            </div>
          );

          return row.href ? (
            <Link key={`${item.rank}-${row.label}-${index}`} href={row.href}>
              {content}
            </Link>
          ) : (
            <div key={`${item.rank}-${row.label}-${index}`}>{content}</div>
          );
        })}
      </div>
    </article>
  );
}
