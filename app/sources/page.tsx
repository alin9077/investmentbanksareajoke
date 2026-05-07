import { ExternalLink } from "lucide-react";
import { getStaticSources } from "@/lib/data/static-site";

export default function SourcesPage() {
  const sources = getStaticSources();

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-medium uppercase text-accent">Collection review</p>
        <h2 className="mt-2 font-serif text-4xl font-medium text-white">Source candidates</h2>
        <p className="mt-2 max-w-3xl text-sm text-silver">
          These sources are wired as the initial automation target list. Each live collector stores raw observations first, then normalized calls for review.
        </p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {sources.map((source) => (
          <a key={source.name} href={source.url} target="_blank" rel="noreferrer" className="rounded-[10px] border border-line bg-charcoal p-5 hover:border-frost">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-lg font-semibold text-white">{source.name}</div>
                <div className="mt-1 text-sm text-stone">{source.type} · {source.status}</div>
              </div>
              <ExternalLink className="h-4 w-4 text-silver" />
            </div>
            <p className="mt-3 text-sm text-frost">{source.coverage}</p>
            <p className="mt-2 text-sm text-stone">{source.notes}</p>
          </a>
        ))}
      </div>
    </div>
  );
}
