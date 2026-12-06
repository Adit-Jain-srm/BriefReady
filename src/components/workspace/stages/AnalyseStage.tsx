"use client";

import { CircleNotch, WarningCircle } from "@phosphor-icons/react";
import { StatusBadge } from "@/components/StatusBadge";
import {
  MAX_REQUEST_CHARS,
  MIN_REQUEST_CHARS,
} from "@/lib/engine";
import { SAMPLE_DETAILED, SAMPLE_REQUEST } from "@/lib/samples";
import { cn } from "@/lib/utils";
import {
  requirementStatusTone,
  statusToneClass,
} from "../statusStyles";
import { useWorkspace } from "../WorkspaceStore";

export function AnalyseStage() {
  const { state, dispatch, analyse, navigateStage } = useWorkspace();
  const { request, result, loading, error, activeReq } = state;
  const len = request.trim().length;
  const tooShort = len > 0 && len < MIN_REQUEST_CHARS;
  const tooLong = len > MAX_REQUEST_CHARS;
  const invented =
    result?.invention_audit.summary.invented ?? 0;
  const unused = result?.coverage.unused.length ?? 0;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="flex flex-col gap-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold tracking-tight">
              Capture request
            </h2>
            <p className="text-sm text-muted">
              Paste one project request. Original wording stays the evidence
              source.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              className="min-h-11 text-xs text-muted underline-offset-2 hover:text-ink hover:underline"
              onClick={() =>
                dispatch({ type: "SET_REQUEST", request: SAMPLE_REQUEST })
              }
            >
              Sample
            </button>
            <button
              type="button"
              className="min-h-11 text-xs text-muted underline-offset-2 hover:text-ink hover:underline"
              onClick={() =>
                dispatch({ type: "SET_REQUEST", request: SAMPLE_DETAILED })
              }
            >
              Detailed
            </button>
          </div>
        </div>

        <textarea
          value={request}
          onChange={(e) =>
            dispatch({ type: "SET_REQUEST", request: e.target.value })
          }
          placeholder="Paste the client email or chat request…"
          rows={12}
          className="w-full resize-y border border-line bg-surface p-4 text-sm leading-relaxed outline-none placeholder:text-muted/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          aria-label="Project request"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p
            className={cn(
              "text-xs tabular-nums text-muted",
              (tooShort || tooLong) && "text-ink",
            )}
          >
            {len.toLocaleString()} / {MAX_REQUEST_CHARS.toLocaleString()} chars
            {tooShort ? ` · min ${MIN_REQUEST_CHARS}` : ""}
          </p>
          <button
            type="button"
            disabled={loading || len < MIN_REQUEST_CHARS || tooLong}
            onClick={() => void analyse()}
            className="inline-flex min-h-11 items-center gap-2 rounded-[2px] border border-brand bg-brand px-5 py-2.5 text-sm font-medium text-paper transition enabled:hover:border-brand-hover enabled:hover:bg-brand-hover enabled:active:scale-[0.98] focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-40"
          >
            {loading ? (
              <>
                <CircleNotch size={18} className="animate-spin" />
                Analysing…
              </>
            ) : (
              <>Analyse request</>
            )}
          </button>
        </div>

        {error && (
          <p
            role="alert"
            className="flex items-start gap-2 border border-line bg-surface p-3 text-sm"
          >
            <WarningCircle size={18} className="mt-0.5 shrink-0" />
            {error}
          </p>
        )}
      </section>

      <section className="flex min-h-[24rem] flex-col gap-3">
        {!result ? (
          <div className="flex flex-1 items-center justify-center border border-dashed border-line p-8 text-center text-sm text-muted">
            Run analysis to see the evidence ledger, gaps, readiness and
            coverage.
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
              <span className="border border-line px-2 py-1 uppercase tracking-[0.12em]">
                {result.meta.mode}
              </span>
              <span className="border border-line px-2 py-1">
                Readiness {result.readiness.score} · {result.readiness.band}
              </span>
              {result.meta.azure_attempted && !result.meta.azure_ok && (
                <span title={result.meta.azure_error ?? undefined}>
                  {(result.meta.provider_id === "openai"
                    ? "OpenAI-compatible"
                    : "Azure")}{" "}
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
                <span className={statusToneClass("conflict")}>
                  Invention audit: {invented} invented line
                  {invented === 1 ? "" : "s"}
                </span>
              )}
              {unused > 0 && (
                <span>
                  {unused} unused clause{unused === 1 ? "" : "s"}
                </span>
              )}
            </div>

            {(result.conflicts.length > 0 ||
              (result.clarification_plan?.question_ids.length ?? 0) > 0 ||
              (result.dependency_graph?.nodes.length ?? 0) > 0) && (
              <div className="space-y-2 border border-line bg-surface p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">Resolve preview</h3>
                  <button
                    type="button"
                    onClick={() => navigateStage("resolve")}
                    className="min-h-11 cursor-pointer px-2 text-xs underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                  >
                    Open Resolve
                  </button>
                </div>
                {result.conflicts.length > 0 && (
                  <button
                    type="button"
                    onClick={() => navigateStage("resolve")}
                    className={cn(
                      "flex min-h-11 w-full cursor-pointer items-start gap-2 border border-danger bg-paper p-3 text-left text-sm transition hover:bg-danger hover:text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger",
                      statusToneClass("conflict"),
                    )}
                  >
                    <WarningCircle size={18} className="mt-0.5 shrink-0" />
                    <span>
                      {result.conflicts.length} open conflict
                      {result.conflicts.length === 1 ? "" : "s"} — pick a side
                      in Resolve
                    </span>
                  </button>
                )}
                {(result.clarification_plan?.question_ids.length ?? 0) > 0 && (
                  <div>
                    <p className="text-xs text-muted">
                      Ask {result.clarification_plan!.question_ids.length} first
                      · target {result.clarification_plan!.target_band} · est.{" "}
                      {result.clarification_plan!.estimated_score}
                    </p>
                    <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
                      {result.clarification_plan!.question_ids
                        .slice(0, 4)
                        .map((id) => {
                          const q = result.questions.find((x) => x.id === id);
                          return <li key={id}>{q?.question ?? id}</li>;
                        })}
                    </ol>
                  </div>
                )}
                {(result.dependency_graph?.nodes.length ?? 0) > 0 && (
                  <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted">
                    Graph · {result.dependency_graph!.nodes.length} nodes ·{" "}
                    {result.dependency_graph!.edges.length} edges
                    {(result.dependency_graph!.cycles?.length ?? 0) > 0
                      ? ` · ${result.dependency_graph!.cycles!.length} cycles`
                      : ""}
                  </p>
                )}
              </div>
            )}

            <div className="space-y-2 overflow-y-auto max-h-[50vh] pr-1">
              <h3 className="text-sm font-semibold">Requirement ledger</h3>
              {result.requirements.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => dispatch({ type: "SET_ACTIVE_REQ", req: r })}
                  className={cn(
                    "w-full border border-line bg-surface p-3 text-left transition hover:border-ink",
                    activeReq?.id === r.id && "border-ink",
                  )}
                >
                  <div className="mb-1.5 flex flex-wrap items-center gap-2">
                    <StatusBadge
                      status={r.status}
                      className={cn(
                        statusToneClass(requirementStatusTone(r.status)),
                        r.status === "confirmed" &&
                          "border-confirmed bg-transparent",
                        r.status === "excluded" &&
                          "border-danger bg-transparent",
                      )}
                    />
                    <span className="text-[11px] uppercase tracking-[0.12em] text-muted">
                      {r.category}
                    </span>
                    <span className="text-[11px] text-muted">{r.provenance}</span>
                  </div>
                  <p className="font-medium">{r.title}</p>
                  <p className="mt-1 text-sm text-muted">{r.explanation}</p>
                  {r.source_quote ? (
                    <p className="mt-2 font-mono text-[12px] text-ink/80">
                      “{r.source_quote}”
                      {r.source_start != null && (
                        <span className="text-muted">
                          {" "}
                          [{r.source_start}:{r.source_end}]
                        </span>
                      )}
                    </p>
                  ) : (
                    <p className="mt-2 text-xs text-muted">
                      No source quote (Missing)
                    </p>
                  )}
                </button>
              ))}
            </div>

            <div>
              <h3 className="mb-2 text-sm font-semibold">Gap radar</h3>
              <div className="grid gap-2 sm:grid-cols-2">
                {result.gaps.map((g) => (
                  <div key={g.category} className="border border-line bg-surface p-3">
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <p className="text-sm font-medium">{g.label}</p>
                      <StatusBadge
                        status={
                          g.coverage === "confirmed"
                            ? "confirmed"
                            : g.coverage === "excluded"
                              ? "excluded"
                              : g.coverage === "unclear"
                                ? "unclear"
                                : "missing"
                        }
                        className={cn(
                          statusToneClass(
                            requirementStatusTone(g.coverage),
                          ),
                          g.coverage === "confirmed" &&
                            "border-confirmed bg-transparent",
                          g.coverage === "excluded" &&
                            "border-danger bg-transparent",
                        )}
                      />
                    </div>
                    <p className="text-xs text-muted">{g.note}</p>
                  </div>
                ))}
              </div>
            </div>

            {unused > 0 && (
              <div className="space-y-2 border border-line p-3 text-sm">
                <p className="font-medium">Unused clauses ({unused})</p>
                <p className="text-muted">
                  Run a bounded recovery pass (max 20 clauses) so the model can
                  propose quotes for uncovered text. Engine still decides.
                </p>
                <button
                  type="button"
                  disabled={loading || result.meta.mode === "rules-only"}
                  onClick={() => void analyse({ recover: true })}
                  className="inline-flex min-h-11 items-center gap-2 border border-line px-4 text-sm disabled:opacity-40"
                  title={
                    result.meta.mode === "rules-only"
                      ? "Recovery needs a configured LLM provider"
                      : undefined
                  }
                >
                  Recover unused clauses
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
