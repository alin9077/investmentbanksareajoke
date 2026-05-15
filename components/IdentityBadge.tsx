"use client";

import { useState } from "react";
import type { IdentityVisual } from "@/lib/intelligence/stock-model";

type IdentityBadgeProps = {
  identity: IdentityVisual;
  shape: "circle" | "square";
  size?: "sm" | "md";
  label: string;
};

export function IdentityBadge({ identity, shape, size = "md", label }: IdentityBadgeProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const dimensions = size === "sm" ? "h-5 w-5 text-[10px]" : "h-10 w-10 text-xs";
  const radius = shape === "circle" ? "rounded-full" : "rounded-[8px]";
  const showImage = Boolean(identity.imageUrl && !imageFailed);

  return (
    <div
      aria-label={label}
      className={`flex shrink-0 items-center justify-center overflow-hidden border border-line font-semibold text-obsidian ${dimensions} ${radius}`}
      style={showImage ? undefined : { background: identity.tone }}
      title={label}
    >
      {showImage ? (
        <img
          src={identity.imageUrl}
          alt={label}
          className={`h-full w-full object-cover ${radius}`}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImageFailed(true)}
        />
      ) : (
        identity.initials
      )}
    </div>
  );
}
