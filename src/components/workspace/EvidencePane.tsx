"use client";

import { useEffect, useRef } from "react";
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
  const markRef = useRef<HTMLElement | null>(null);

  const start = highlight != null ? Math.min(highlight.start, text.length) : -1;
  const end = highlight != null ? Math.min(highlight.end, text.length) : -1;
  const hasMark = highlight != null && start >= 0 && end > start;

  useEffect(() => {
    if (!hasMark) return;
    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    markRef.current?.scrollIntoView({
      block: "nearest",
      behavior: reduceMotion ? "auto" : "smooth",
    });
  }, [hasMark, start, end, text]);

  return (
    <div
      className={cn(
        "max-h-[48svh] overflow-y-auto border border-line bg-surface p-4 font-mono text-[13px] leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]",
        className,
      )}
    >
      {!hasMark ? (
        <span>{text}</span>
      ) : (
        <>
          <span>{text.slice(0, start)}</span>
          <mark
            key={`${start}-${end}`}
            ref={markRef}
            className="mark-evidence rounded-sm px-0.5"
          >
            {text.slice(start, end)}
          </mark>
          <span>{text.slice(end)}</span>
        </>
      )}
    </div>
  );
}
