"use client";

import { useState, useTransition } from "react";
import type { ReviewStatus } from "@/lib/data/types";

const statuses: ReviewStatus[] = ["draft", "needs_source", "needs_quote_review", "verified", "excluded"];

export function ReviewStatusControl({ callId, initialStatus }: { callId: string; initialStatus: ReviewStatus }) {
  const [status, setStatus] = useState(initialStatus);
  const [isPending, startTransition] = useTransition();
  const isStaticExport = process.env.NEXT_PUBLIC_STATIC_EXPORT === "true";

  return (
    <select
      aria-label="Review status"
      value={status}
      disabled={isPending}
      onChange={(event) => {
        const nextStatus = event.target.value as ReviewStatus;
        setStatus(nextStatus);
        if (isStaticExport) return;
        startTransition(async () => {
          const response = await fetch(`/api/calls/${callId}/review`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ reviewStatus: nextStatus })
          });
          if (!response.ok) setStatus(status);
        });
      }}
      className="rounded-full border border-frost bg-transparent px-3 py-1 text-xs text-white outline-none transition hover:border-white disabled:opacity-50"
    >
      {statuses.map((item) => (
        <option key={item} value={item}>
          {item.replaceAll("_", " ")}
        </option>
      ))}
    </select>
  );
}
