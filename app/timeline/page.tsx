import { CallsTable } from "@/components/CallsTable";
import { getStaticCalls } from "@/lib/data/static-site";

export default function TimelinePage() {
  const calls = getStaticCalls();

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-medium uppercase text-accent">Chronological review</p>
        <h2 className="mt-2 font-serif text-4xl font-medium text-white">Analyst call timeline</h2>
        <p className="mt-2 text-sm text-silver">Chronological calls across sources, ready for quote review and manual cleanup.</p>
      </div>
      <CallsTable calls={calls} />
    </div>
  );
}
