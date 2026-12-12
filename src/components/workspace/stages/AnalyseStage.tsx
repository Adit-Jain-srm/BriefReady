"use client";

import { assembleEvidence } from "@/core/evidence/sources";
import type { Requirement } from "@/lib/engine";
import { cn } from "@/lib/utils";
import { AnalyseProgress } from "../AnalyseProgress";
import { CommercialRadar } from "../CommercialRadar";
import { AnalysisCoverage } from "../AnalysisCoverage";
import { RequestEditor } from "../RequestEditor";
import { RequirementLedger } from "../RequirementLedger";
import { statusToneClass } from "../statusStyles";
import { useWorkspace } from "../WorkspaceStore";
import { isAnalysisStale } from "../workspace-state";

export function AnalyseStage({
  onResolve,
}: {
  onResolve: (id?: string) => void;
}) {
  const { state, dispatch } = useWorkspace();
  const { result, loading, error, streamStage, streamPartial } = state;
  const stale = isAnalysisStale(state);
  const invented = result?.invention_audit.summary.invented ?? 0;
  const conflicts =
    result?.conflicts.filter((c) => c.resolution === "open").length ?? 0;
  const priority = result?.clarification_plan?.question_ids.length ?? 0;

  function inspect(row: Requirement) {
    dispatch({ type: "SET_ACTIVE_REQ", req: row });
    if (window.matchMedia("(max-width: 1023px)").matches) {
      document.getElementById("source-archive")?.focus();
    }
  }

  return (
    <div className="min-w-0 space-y-4">
      {result ? (
        <details className="border-b border-line pb-2" open={stale}>
          <summary className="py-2 text-sm font-medium text-brand">
            Edit request ·{" "}
            {state.sources.length > 0 &&
              `${state.sources.length} file${state.sources.length === 1 ? "" : "s"} · `}
            {assembleEvidence(
              state.request,
              state.sources,
            ).text.length.toLocaleString()}{" "}
            characters
          </summary>
          <div className="py-3">
            <RequestEditor />
          </div>
        </details>
      ) : (
        <RequestEditor />
      )}

      {error && (
        <p
          role="alert"
          className="border-l-2 border-danger bg-surface p-3 text-sm"
        >
          {error}
        </p>
      )}
      <AnalyseProgress
        stage={streamStage}
        partial={streamPartial}
        loading={loading}
      />

      {result && !stale && !loading && (
        <>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <div className="flex items-baseline gap-1 font-display">
              <span className="text-5xl tabular-nums">
                {result.readiness.score}
              </span>
              <span className="text-xl text-muted">/ 100</span>
            </div>
            <div className="min-w-36 flex-1">
              <h2 className="font-medium">Readiness</h2>
              <p className="text-sm text-muted first-letter:uppercase">
                {result.readiness.band.replaceAll("_", " ")} ·{" "}
                {result.meta.mode}
              </p>
            </div>
            {(conflicts > 0 || priority > 0) && (
              <button
                type="button"
                onClick={() => onResolve()}
                className={cn(
                  "min-h-11 text-left text-sm underline underline-offset-4",
                  conflicts ? "text-danger" : "text-brand",
                )}
              >
                {conflicts ? (
                  <>
                    Resolve {conflicts} open conflict
                    {conflicts === 1 ? "" : "s"}
                  </>
                ) : (
                  <>
                    Review {priority} priority question
                    {priority === 1 ? "" : "s"}
                  </>
                )}
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted empty:hidden">
            {result.meta.azure_attempted && !result.meta.azure_ok && (
              <span title={result.meta.azure_error ?? undefined}>
                {result.meta.provider_id === "openai"
                  ? "OpenAI-compatible"
                  : "Azure"}{" "}
                unavailable — rules-only
                {result.meta.azure_error
                  ? `: ${result.meta.azure_error.slice(0, 80)}`
                  : ""}
              </span>
            )}
            {result.meta.provider_id &&
              result.meta.provider_id !== "none" &&
              result.meta.provider_ok && (
                <span>Provider {result.meta.provider_id}</span>
              )}
            {invented > 0 && (
              <details
                className={cn(
                  "border border-line px-2 py-1",
                  statusToneClass("conflict"),
                )}
              >
                <summary className="cursor-pointer">
                  Invention audit: {invented} invented line
                  {invented === 1 ? "" : "s"}
                </summary>
                <ul className="mt-2 max-h-32 space-y-1 overflow-y-auto text-[11px] text-muted">
                  {result.invention_audit.items
                    .filter((item) => item.verdict === "invented")
                    .slice(0, 8)
                    .map((item) => (
                      <li key={`${item.section_id}-${item.line.slice(0, 24)}`}>
                        {item.line.slice(0, 140)}
                        {item.line.length > 140 ? "…" : ""}
                      </li>
                    ))}
                </ul>
              </details>
            )}
          </div>
          <CommercialRadar report={result.commercial} onResolve={onResolve} />
          <RequirementLedger
            requirements={result.requirements}
            inspect={inspect}
          />
          <AnalysisCoverage result={result} inspect={inspect} />
        </>
      )}
    </div>
  );
}
