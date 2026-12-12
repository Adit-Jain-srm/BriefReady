"use client";

import { CircleNotch } from "@phosphor-icons/react";
import { StatusBadge } from "@/components/StatusBadge";
import { cn } from "@/lib/utils";
import type {
  AnalyzeStreamPartial,
  AnalyzeStreamStage,
} from "@/lib/analyze-stream-client";

type Props = {
  stage: AnalyzeStreamStage | null;
  partial: AnalyzeStreamPartial | null;
  loading: boolean;
};

export function AnalyseProgress({ stage, partial, loading }: Props) {
  if (!loading && !stage && !partial) return null;

  const pct =
    stage && stage.total > 0
      ? Math.min(100, Math.round(((stage.index + 1) / stage.total) * 100))
      : loading
        ? 8
        : 0;

  const label = stage?.label ?? (loading ? "Starting analyse…" : "Analyse");

  return (
    <div
      className="analyse-stream border border-line bg-surface"
      role="status"
      aria-live="polite"
      aria-busy={loading}
      aria-label={label}
    >
      <div className="flex items-center justify-between gap-3 border-b border-line px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          {loading ? (
            <CircleNotch
              size={16}
              className="analyse-stream__spin shrink-0 text-ink"
              aria-hidden
            />
          ) : null}
          <p className="truncate text-sm font-medium" id="analyse-stream-label">
            {label}
          </p>
        </div>
        <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted">
          {pct}%
        </span>
      </div>

      <div
        className="analyse-stream__track h-0.5 w-full bg-line"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-labelledby="analyse-stream-label"
      >
        <div
          className="analyse-stream__fill h-full bg-ink transition-[width] duration-500 ease-out"
          style={{ width: `${pct}%` }}
          aria-hidden
        />
      </div>

      {stage ? (
        <ol className="flex flex-wrap gap-1.5 px-3 py-2">
          {Array.from({ length: stage.total }, (_, i) => {
            const done = i < stage.index;
            const current = i === stage.index;
            return (
              <li
                key={i}
                className={cn(
                  "h-1.5 w-6 rounded-[1px] transition-colors duration-300",
                  done && "bg-ink",
                  current && "analyse-stream__pulse bg-ink/70",
                  !done && !current && "bg-line",
                )}
                aria-hidden
              />
            );
          })}
        </ol>
      ) : null}

      {partial &&
      Array.isArray(partial.requirements) &&
      partial.readiness ? (
        <div className="analyse-stream__ledger space-y-2 border-t border-line px-3 py-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
            <span className="border border-line px-2 py-0.5 uppercase tracking-[0.12em]">
              {partial.mode === "hybrid-preview" ? "hybrid" : "rules"} preview
            </span>
            <span>
              Readiness {partial.readiness.score} · {partial.readiness.band}
            </span>
            {partial.meta_hint ? (
              <span className="text-muted/80">{partial.meta_hint}</span>
            ) : null}
          </div>
          <ul className="max-h-48 space-y-1.5 overflow-y-auto">
            {partial.requirements.slice(0, 10).map((r, i) => (
              <li
                key={r.id || `preview-${i}`}
                className="analyse-stream__row border border-line/80 bg-paper/60 p-2"
                style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}
              >
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <StatusBadge status={r.status} />
                  <span className="text-[10px] uppercase tracking-[0.12em] text-muted">
                    {r.category}
                  </span>
                </div>
                <p className="text-sm font-medium leading-snug">{r.title}</p>
              </li>
            ))}
          </ul>
          {partial.requirements.length > 10 ? (
            <p className="text-xs text-muted">
              +{partial.requirements.length - 10} more forming…
            </p>
          ) : null}
        </div>
      ) : loading ? (
        <div className="space-y-2 px-3 py-3" aria-hidden>
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="analyse-stream__skel h-12 border border-dashed border-line"
              style={{ animationDelay: `${i * 120}ms` }}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
