const columns = [
  "ticker",
  "company",
  "call_date",
  "analyst_name",
  "firm",
  "rating_action",
  "rating",
  "prior_rating",
  "price_target",
  "prior_price_target",
  "source_url",
  "source_title",
  "quote_snippet",
  "rationale_summary",
  "notes"
];

export default function ImportPage() {
  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-medium uppercase text-accent">Manual enrichment</p>
        <h2 className="mt-2 font-serif text-4xl font-medium text-white">CSV import template</h2>
        <p className="mt-2 max-w-3xl text-sm text-silver">
          Use this template for manually gathered analyst calls and quote snippets. The upload commit flow will validate and dedupe rows before records are verified.
        </p>
      </div>
      <div className="rounded-[10px] border border-line bg-charcoal p-5">
        <div className="overflow-x-auto rounded-[10px] border border-line bg-pewter p-3 font-mono text-xs text-frost">
          {columns.join(",")}
        </div>
      </div>
    </div>
  );
}
