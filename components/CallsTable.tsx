import Link from "next/link";
import { StatusBadge } from "./StatusBadge";
import { ReviewStatusControl } from "./ReviewStatusControl";
import type { AnalystCall } from "@/lib/data/types";
import { formatMoney } from "@/lib/data/format";

export function CallsTable({ calls }: { calls: AnalystCall[] }) {
  return (
    <div className="overflow-hidden rounded-[10px] border border-line bg-charcoal">
      <table className="min-w-full divide-y divide-line text-sm">
        <thead className="bg-pewter text-left text-xs font-semibold uppercase text-stone">
          <tr>
            <th className="px-4 py-3">Date</th>
            <th className="px-4 py-3">Ticker</th>
            <th className="px-4 py-3">Analyst</th>
            <th className="px-4 py-3">Firm</th>
            <th className="px-4 py-3">Rating</th>
            <th className="px-4 py-3">Target</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Review</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {calls.map((call) => (
            <tr key={call.id} className="hover:bg-slatepanel/60">
              <td className="px-4 py-3 text-silver">{call.callDate}</td>
              <td className="px-4 py-3 font-medium text-white">
                <Link href={`/stocks/${call.ticker}`}>{call.ticker}</Link>
              </td>
              <td className="px-4 py-3 text-frost">{call.analyst}</td>
              <td className="px-4 py-3 text-frost">{call.firm}</td>
              <td className="px-4 py-3 text-frost">{call.rating}</td>
              <td className="px-4 py-3 text-frost">{call.priceTarget ? formatMoney(call.priceTarget, "USD") : "n/a"}</td>
              <td className="px-4 py-3">
                <StatusBadge status={call.reviewStatus} />
              </td>
              <td className="px-4 py-3">
                <ReviewStatusControl callId={call.id} initialStatus={call.reviewStatus} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
