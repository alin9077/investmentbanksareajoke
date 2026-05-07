import { clsx } from "clsx";
import type { ReviewStatus } from "@/lib/data/types";

const styles: Record<ReviewStatus, string> = {
  draft: "border-stone text-stone",
  needs_source: "border-accent text-accent",
  needs_quote_review: "border-frost text-frost",
  verified: "border-white text-white",
  excluded: "border-ash text-ash"
};

export function StatusBadge({ status }: { status: ReviewStatus }) {
  return <span className={clsx("rounded-full border px-2 py-1 text-xs font-medium", styles[status])}>{status.replaceAll("_", " ")}</span>;
}
