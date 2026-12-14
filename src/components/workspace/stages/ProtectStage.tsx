"use client";

import { focusWorkspace } from "../focus";
import { isAnalysisStale } from "../workspace-state";
import { ScopeFingerprint } from "../ScopeFingerprint";
import { CircleNotch, WarningCircle } from "@phosphor-icons/react";
import { MAX_REQUEST_CHARS, MIN_REQUEST_CHARS } from "@/lib/engine";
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
  } = state;
  const stale = isAnalysisStale(state);
  const baseLen = protectBaseline.trim().length;
  const revLen = protectRevision.trim().length;
  const usingFiles = Boolean(
    result?.source_pages?.some(p => p.kind !== "text" && p.kind !== "reply") && protectBaseline.trim() === result.original_request,
  );
  const canCompare =
    (usingFiles ||
      (baseLen >= MIN_REQUEST_CHARS && baseLen <= MAX_REQUEST_CHARS)) &&
    revLen >= MIN_REQUEST_CHARS &&
    revLen <= MAX_REQUEST_CHARS;
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="font-display text-3xl">Protect the agreed scope</h2>
        <p className="text-sm text-muted">
          Sign the current ledger, or compare two versions of a request to see
          what changed.
        </p>
      </div>

      {!result && (
        <p className="border border-dashed border-line p-4 text-sm text-muted">
          Analyse a request first so baseline can be seeded from the original.
        </p>
      )}

      {stale && (
        <p
          role="status"
          className="flex items-start gap-2 border border-line bg-surface p-3 text-sm"
        >
          <WarningCircle size={18} className="mt-0.5 shrink-0" />
          Request text changed since analysis. Re-analyse before comparing or
          signing scope.
        </p>
      )}

      <ScopeFingerprint key={result?.original_request} />
      <h3 className="font-display text-2xl">Compare requests</h3>
      <div className="grid gap-4 lg:grid-cols-2">
        <label className="flex flex-col gap-2">
          <span className="text-sm font-medium">
            Baseline{usingFiles && " · reviewed sources"}
          </span>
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
            placeholder="Paste the revised client request…"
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
          disabled={loading || !canCompare || stale}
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
              dispatch({
                type: "SET_PROTECT_BASELINE",
                value: result.original_request,
              })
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
          {(protectCompare.baseline.meta.mode === "rules-only" ||
            protectCompare.revised.meta.mode === "rules-only") && (
            <p
              role="status"
              className="flex items-start gap-2 border border-line bg-paper p-3 text-sm"
            >
              <WarningCircle size={18} className="mt-0.5 shrink-0" />
              <span>
                Compare used rules-only for{" "}
                {protectCompare.baseline.meta.mode === "rules-only" &&
                protectCompare.revised.meta.mode === "rules-only"
                  ? "both sides"
                  : protectCompare.baseline.meta.mode === "rules-only"
                    ? "baseline"
                    : "revision"}
                {protectCompare.baseline.meta.azure_error ||
                protectCompare.revised.meta.azure_error
                  ? ` (${[
                      protectCompare.baseline.meta.azure_error,
                      protectCompare.revised.meta.azure_error,
                    ]
                      .filter(Boolean)
                      .join("; ")
                      .slice(0, 120)})`
                  : ""}
                . Hybrid may apply on retry when the provider is available.
              </span>
            </p>
          )}
          <div className="flex flex-wrap gap-3 text-sm">
            <span>
              Readiness {protectCompare.report.readiness_before.score} →{" "}
              {protectCompare.report.readiness_after.score}
            </span>
            <span className="text-danger">
              +{protectCompare.report.summary.added} / −
              {protectCompare.report.summary.removed} / Δ
              {protectCompare.report.summary.changed} / !
              {protectCompare.report.summary.conflicted}
            </span>
          </div>
          {protectCompare.impact ? (
            <div className="border-t border-line pt-3 text-sm">
              <p className="font-medium text-danger">
                Impact severity: {protectCompare.impact.severity}
              </p>
              <p className="mt-1 text-[11px] uppercase tracking-[0.12em] text-muted">
                low = wording · medium = scope shift · high = deliverable risk
              </p>
              {protectCompare.impact.risk_flags.length > 0 ? (
                <ul className="mt-2 list-inside list-disc text-muted">
                  {protectCompare.impact.risk_flags.slice(0, 6).map((f) => (
                    <li key={f.code + f.message}>{f.message}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-muted">
                  No elevated risk flags on this revision.
                </p>
              )}
            </div>
          ) : (
            <p className="border-t border-line pt-3 text-sm text-muted">
              Impact report unavailable for this compare.
            </p>
          )}
          <ul className="max-h-64 space-y-2 overflow-y-auto text-sm">
            {protectCompare.report.items
              .filter((i) => i.kind !== "unchanged")
              .toSorted((a, b) => {
                const rank = (kind: string) =>
                  kind === "conflicted"
                    ? 0
                    : kind === "removed"
                      ? 1
                      : kind === "added"
                        ? 2
                        : 3;
                return rank(a.kind) - rank(b.kind);
              })
              .map((item, index) => (
                <li
                  key={`${item.kind}-${item.claim_key}`}
                  className="protect-drift-row border-b border-line py-2 last:border-0"
                  style={{ animationDelay: `${Math.min(index, 12) * 35}ms` }}
                >
                  <span className="mr-2 text-[11px] uppercase tracking-[0.12em] text-danger">
                    {item.kind}
                  </span>
                  <span className="font-mono text-xs">{item.claim_key}</span>
                  <p className="text-muted">{item.note}</p>
                </li>
              ))}
          </ul>
        </div>
      )}

      {protectCompare && !protectCompare.revised.source_pages?.some(p => p.kind !== "text") && !protectCompare.revised.reply_evidence && (
        <button
          type="button"
          className="min-h-11 self-start border border-line px-4 text-sm"
          onClick={(e) => {
            const button = e.currentTarget;
            if (
              typeof window !== "undefined" &&
              !window.confirm(
                state.sources.length
                  ? "Replace the current project with this revised text? The attached sources, snapshot and replies will be removed from the draft."
                  : "Replace the current ledger with the revised analysis? Snapshot and replies will reset.",
              )
            ) {
              button.focus();
              return;
            }
            if (state.sources.length)
              dispatch({ type: "SET_SOURCES", sources: [] });
            dispatch({
              type: "SET_RESULT",
              result: protectCompare.revised,
            });
            dispatch({
              type: "SET_REQUEST",
              request: protectCompare.revised.original_request,
            });
            dispatch({
              type: "SET_PROTECT_BASELINE",
              value: protectCompare.revised.original_request,
            });
            dispatch({
              type: "SET_TOAST",
              toast: "Adopted revised analysis as current scope.",
            });
            focusWorkspace();
          }}
        >
          Adopt revised analysis as current scope
        </button>
      )}
      {protectCompare && (
        <button
          type="button"
          className="min-h-11 self-start px-3 text-sm underline"
          onClick={() => {
            dispatch({ type: "SET_PROTECT_COMPARE", value: null });
            focusWorkspace();
          }}
        >
          Dismiss comparison and keep current scope
        </button>
      )}
    </div>
  );
}
