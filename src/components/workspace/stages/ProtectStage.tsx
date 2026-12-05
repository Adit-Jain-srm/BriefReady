"use client";

import { CircleNotch, WarningCircle } from "@phosphor-icons/react";
import {
  MAX_REQUEST_CHARS,
  MIN_REQUEST_CHARS,
} from "@/lib/engine";
import { cn } from "@/lib/utils";
import { useWorkspace } from "../WorkspaceStore";

export function ProtectStage() {
  const { state, dispatch, compare } = useWorkspace();
  const {
    result,
    protectBaseline,
    protectRevision,
    protectCompare,
    loading,
    error,
    snapshot,
  } = state;

  const baseLen = protectBaseline.trim().length;
  const revLen = protectRevision.trim().length;
  const canCompare =
    baseLen >= MIN_REQUEST_CHARS &&
    revLen >= MIN_REQUEST_CHARS &&
    baseLen <= MAX_REQUEST_CHARS &&
    revLen <= MAX_REQUEST_CHARS;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-base font-semibold tracking-tight">
          Compare and preserve scope
        </h2>
        <p className="text-sm text-muted">
          Diff a baseline request against a revision. Sign Confirmed scope when
          ready (snapshot wave).
        </p>
      </div>

      {!result && (
        <p className="border border-dashed border-line p-4 text-sm text-muted">
          Analyse a request first so baseline can be seeded from the original.
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <label className="flex flex-col gap-2">
          <span className="text-sm font-medium">Baseline</span>
          <textarea
            value={protectBaseline}
            onChange={(e) =>
              dispatch({ type: "SET_PROTECT_BASELINE", value: e.target.value })
            }
            rows={10}
            className="w-full resize-y border border-line bg-surface p-3 text-sm leading-relaxed outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          />
        </label>
        <label className="flex flex-col gap-2">
          <span className="text-sm font-medium">Revised</span>
          <textarea
            value={protectRevision}
            onChange={(e) =>
              dispatch({ type: "SET_PROTECT_REVISION", value: e.target.value })
            }
            rows={10}
            className="w-full resize-y border border-line bg-surface p-3 text-sm leading-relaxed outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={loading || !canCompare}
          onClick={() => void compare()}
          className="inline-flex min-h-11 items-center gap-2 bg-ink px-5 py-2.5 text-sm font-medium text-paper transition enabled:hover:opacity-90 disabled:opacity-40"
        >
          {loading ? (
            <>
              <CircleNotch size={18} className="animate-spin" />
              Comparing…
            </>
          ) : (
            <>Compare scope</>
          )}
        </button>
        {result && (
          <button
            type="button"
            className="min-h-11 border border-line px-4 text-sm text-muted"
            onClick={() =>
              dispatch({ type: "SET_PROTECT_BASELINE", value: result.original_request })
            }
          >
            Use analysed request as baseline
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="flex gap-2 border border-line p-3 text-sm">
          <WarningCircle size={18} className="shrink-0" />
          {error}
        </p>
      )}

      {protectCompare && (
        <div className="space-y-4 border border-line bg-surface p-4">
          <div className="flex flex-wrap gap-3 text-sm">
            <span>
              Readiness {protectCompare.report.readiness_before.score} →{" "}
              {protectCompare.report.readiness_after.score}
            </span>
            <span className="text-muted">
              +{protectCompare.report.summary.added} / −
              {protectCompare.report.summary.removed} / Δ
              {protectCompare.report.summary.changed} / !
              {protectCompare.report.summary.conflicted}
            </span>
          </div>
          {protectCompare.impact && (
            <div className="border-t border-line pt-3 text-sm">
              <p className="font-medium">
                Impact severity: {protectCompare.impact.severity}
              </p>
              <ul className="mt-2 list-inside list-disc text-muted">
                {protectCompare.impact.risk_flags.slice(0, 6).map((f) => (
                  <li key={f.code}>{f.message}</li>
                ))}
              </ul>
            </div>
          )}
          <ul className="max-h-64 space-y-2 overflow-y-auto text-sm">
            {protectCompare.report.items
              .filter((i) => i.kind !== "unchanged")
              .map((item) => (
                <li
                  key={`${item.kind}-${item.claim_key}`}
                  className="border-b border-line py-2 last:border-0"
                >
                  <span
                    className={cn(
                      "mr-2 text-[11px] uppercase tracking-[0.12em]",
                      item.kind === "conflicted" ? "text-ink" : "text-muted",
                    )}
                  >
                    {item.kind}
                  </span>
                  <span className="font-mono text-xs">{item.claim_key}</span>
                  <p className="text-muted">{item.note}</p>
                </li>
              ))}
          </ul>
        </div>
      )}

      <div className="border border-dashed border-line p-4 text-sm text-muted">
        <p className="font-medium text-ink">Signed scope snapshot</p>
        <p className="mt-1">
          {snapshot
            ? `Signed ${snapshot.createdAt} · ${snapshot.hash.slice(0, 16)}…`
            : "Sign / verify lands in the snapshot wave — placeholder ready."}
        </p>
      </div>
    </div>
  );
}
