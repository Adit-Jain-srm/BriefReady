"use client";

import { useMemo } from "react";
import { cn } from "@/lib/utils";

export function EvidencePane({
  text,
  highlight,
  className,
}: {
  text: string;
  highlight: { start: number; end: number } | null;
  className?: string;
}) {
  const nodes = useMemo(() => {
    if (!highlight || highlight.start < 0 || highlight.end <= highlight.start) {
      return [<span key="all">{text}</span>];
    }
    const { start, end } = highlight;
    return [
      <span key="a">{text.slice(0, start)}</span>,
      <mark key="m" className="mark-evidence rounded-[2px] px-0.5">
        {text.slice(start, end)}
      </mark>,
      <span key="b">{text.slice(end)}</span>,
    ];
  }, [text, highlight]);

  return (
    <div
      className={cn(
        "bg-surface border border-line p-4 font-mono text-[13px] leading-relaxed whitespace-pre-wrap",
        className,
      )}
    >
      {nodes}
    </div>
  );
}
