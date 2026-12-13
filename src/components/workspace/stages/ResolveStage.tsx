"use client";

import { useMemo, useState } from "react";
import type { AnalysisResult, ConflictSide } from "@/core/domain";
import { excerpt } from "@/core/evidence/citations";
import { evidenceCorpus } from "@/core/evidence/corpus";
import { sourceAt, pageLabel } from "@/core/evidence/sources";
import { focusWorkspace } from "../focus";
import { isAnalysisStale } from "../workspace-state";
import { CircleNotch, WarningCircle } from "@phosphor-icons/react";
import { askOrder, buildDependencyGraph } from "@/core/dependencies/graph";
import { optimizeClarifications } from "@/core/clarification/optimize";
import { openTerms } from "@/core/commercial/summary";
import { CommercialQuestions } from "../CommercialQuestions";
import { CopyButton } from "@/components/CopyButton";
import { downloadBlob } from "@/lib/download";
import { cn } from "@/lib/utils";
import { requirementStatusTone, statusToneClass } from "../statusStyles";
import { useWorkspace } from "../WorkspaceStore";

function ConflictExcerpt({
  result,
  side,
}: {
  result: AnalysisResult;
  side: ConflictSide;
}) {
  const start = side.source_start,
    end = side.source_end;
  if (start == null || end == null) return <>“{side.source_quote}”</>;
  const page = sourceAt(result.source_pages, start, end);
  if (!page) return <>“{side.source_quote}”</>;
  return (
    <>
      <strong className="block [overflow-wrap:anywhere]">
        {pageLabel(page)}
      </strong>
      “
      {excerpt(
        evidenceCorpus(result),
        { start, end, quote: side.source_quote },
        page,
      )}
      ”
    </>
  );
}

export function ResolveStage() {
  const { state, dispatch, submitReplies, chooseConflict } = useWorkspace();
  const { result, replyAnswers, loading, error } = state;
  const stale = isAnalysisStale(state);
  const [message, setMessage] = useState<{
    source: AnalysisResult;
    body: string;
  } | null>(null);
  const composer = message?.source === result ? message.body : null;
  const [composeError, setComposeError] = useState<string | null>(null);
  const [composeLoading, setComposeLoading] = useState(false);
  const [includeCommercial, setIncludeCommercial] = useState(true);
  const [focusId, setFocusId] = useState<string | null>(null);

  const plan = useMemo(() => {
    if (!result) return null;
    return result.clarification_plan ?? optimizeClarifications(result);
  }, [result]);

  const graphView = useMemo(() => {
    if (!result) {
      return {
        items: [] as ReturnType<typeof askOrder>,
        cycles: [] as string[][],
      };
    }
    const graph =
      result.dependency_graph?.nodes?.length > 0
        ? result.dependency_graph
        : buildDependencyGraph(result);
    return { items: askOrder(graph), cycles: graph.cycles ?? [] };
  }, [result]);

  if (!result) {
    return (
      <div className="flex min-h-[16rem] items-center justify-center border border-dashed border-line p-8 text-sm text-muted">
        Analyse a request before resolving conflicts and clarifications.
      </div>
    );
  }

  const commercial = openTerms(result.commercial);
  const priorityTerms = commercial.slice(0, 3);
  const questionsText = result.questions
    .map((q, i) => `${i + 1}. ${q.question}`)
    .join("\n");

  const composeMessage = async () => {
    setComposeLoading(true);
    setComposeError(null);
    try {
      const res = await fetch("/api/compose", {
        signal: AbortSignal.timeout(45_000),
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          analysis: result,
          question_ids: [
            ...(plan?.question_ids ?? []),
            ...(includeCommercial
              ? priorityTerms.map((term) => term.question_id)
              : []),
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Compose failed");
      const body =
        typeof data.message?.body === "string"
          ? data.message.body
          : typeof data.body === "string"
            ? data.body
            : JSON.stringify(data, null, 2);
      setMessage({ source: result, body });
      requestAnimationFrame(() =>
        document.getElementById("client-message")?.focus(),
      );
    } catch (err) {
      setComposeError(err instanceof Error ? err.message : "Compose failed");
    } finally {
      setComposeLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="font-display text-3xl">Ask and resolve</h2>
        <p className="text-sm text-muted">
          Start with the priority questions. Enter the client’s answers to
          update the scope.
        </p>
      </div>

      {error && (
        <p role="alert" className="flex gap-2 border border-line p-3 text-sm">
          <WarningCircle size={18} className="shrink-0" />
          {error}
        </p>
      )}

      {stale && (
        <p
          role="status"
          className="flex items-start gap-2 border border-line bg-surface p-3 text-sm"
        >
          <WarningCircle size={18} className="mt-0.5 shrink-0" />
          Request text changed since analysis. Re-analyse before resolving
          conflicts or applying replies.
        </p>
      )}

      {plan && plan.question_ids.length > 0 && (
        <section className="border border-line bg-surface p-4">
          <h3 className="text-sm font-semibold">
            Ask these {plan.question_ids.length} first
          </h3>
          <p className="mt-1 text-xs text-muted">
            Estimated readiness after clarification · {plan.estimated_score} /
            100
          </p>
          <ol className="mt-2 list-decimal divide-y divide-line pl-5 text-sm">
            {plan.question_ids.map((id, index) => {
              const q = result.questions.find((x) => x.id === id);
              return (
                <li
                  key={id}
                  className="resolve-order-row"
                  style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}
                >
                  <button
                    type="button"
                    className="min-h-11 w-full py-2 text-left text-brand underline-offset-2 hover:underline"
                    onClick={() =>
                      document.getElementById("answer-" + id)?.focus()
                    }
                  >
                    {q?.question ?? id}
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {graphView.items.length === 0 &&
        result.conflicts.every((c) => c.resolution !== "open") &&
        !commercial.length &&
        result.questions.length === 0 && (
          <p className="border border-dashed border-line p-4 text-sm text-muted">
            Nothing left to resolve — no open conflicts or clarification
            questions.
          </p>
        )}

      {graphView.items.length > 0 && (
        <details
          className="border-y border-line"
          open={graphView.cycles.length > 0}
        >
          <summary className="py-3 text-sm font-medium">
            Resolve order · {graphView.items.length} steps
          </summary>
          {graphView.cycles.length > 0 && (
            <div
              role="status"
              className="flex items-start gap-2 border-b border-line px-4 py-2 text-xs text-ink"
            >
              <WarningCircle size={14} className="mt-0.5 shrink-0" />
              <span>
                {graphView.cycles.length} dependency cycle
                {graphView.cycles.length === 1 ? "" : "s"} detected — listed
                order is best-effort for looped nodes (
                {graphView.cycles
                  .slice(0, 2)
                  .map((c) => c.join(" → "))
                  .join("; ")}
                ).
              </span>
            </div>
          )}
          <ol className="divide-y divide-line">
            {graphView.items.slice(0, 24).map((node, index) => {
              const isQuestion = node.kind === "question";
              const answered =
                isQuestion && Boolean(replyAnswers[node.ref_id]?.trim());
              const resolved = node.status === "resolved" || answered;
              return (
                <li key={node.id}>
                  <button
                    type="button"
                    onClick={() => {
                      const prefix = isQuestion ? "answer-" : "conflict-";
                      document.getElementById(prefix + node.ref_id)?.focus();
                    }}
                    className="flex min-h-11 w-full cursor-pointer items-start gap-3 px-4 py-3 text-left transition hover:bg-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ink"
                  >
                    <span className="mt-0.5 w-7 shrink-0 font-mono text-[11px] tabular-nums text-muted">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                          {node.kind}
                        </span>
                        <span
                          className={cn(
                            "font-mono text-[10px] uppercase tracking-[0.14em]",
                            statusToneClass(
                              requirementStatusTone(
                                resolved
                                  ? "confirmed"
                                  : node.status === "blocked"
                                    ? "conflicted"
                                    : node.status,
                              ),
                            ),
                          )}
                        >
                          {answered
                            ? "drafted"
                            : resolved
                              ? "done"
                              : node.status}
                        </span>
                      </span>
                      <span className="mt-1 block text-sm text-ink">
                        {node.label}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </details>
      )}

      {result.conflicts.length > 0 && (
        <section className="space-y-3">
          <div>
            <h3 className="text-sm font-semibold">Conflicts</h3>
            <p className="mt-1 text-xs text-muted">
              Your choice is recorded as a manual decision. Use a client reply
              for a verified answer.
            </p>
          </div>
          {result.conflicts.map((c) => (
            <div
              key={c.id}
              id={"conflict-" + c.id}
              tabIndex={-1}
              className="border border-line bg-surface p-4"
            >
              <p className="text-sm font-medium">{c.explanation}</p>
              <p
                className={cn(
                  "mt-1 text-xs",
                  statusToneClass(
                    requirementStatusTone(
                      c.chosen_side_index != null ? "confirmed" : "conflicted",
                    ),
                  ),
                )}
              >
                Category {c.category}
                {c.chosen_side_index != null
                  ? ` · chosen side ${c.chosen_side_index + 1} (${c.resolution})`
                  : " · open"}
              </p>
              <ul className="mt-3 space-y-2">
                {c.sides.map((side, idx) => (
                  <li key={side.requirement_id}>
                    <button
                      type="button"
                      disabled={loading || stale || c.resolution !== "open"}
                      onClick={() => void chooseConflict(c.id, idx)}
                      className={
                        c.chosen_side_index === idx
                          ? "flex min-h-11 w-full cursor-pointer items-start gap-2 border border-ink bg-paper px-3 py-2 text-left text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:opacity-40"
                          : "flex min-h-11 w-full cursor-pointer items-start gap-2 border border-line px-3 py-2 text-left text-sm transition hover:border-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:opacity-40"
                      }
                    >
                      <span className="font-mono text-xs text-muted">
                        {idx + 1}
                      </span>
                      <span>
                        {side.title}
                        {c.chosen_side_index === idx && (
                          <span className="ml-2 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                            Selected
                          </span>
                        )}
                        <span className="mt-0.5 block font-mono text-[12px] text-muted">
                          <ConflictExcerpt side={side} result={result} />
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}

      <section className="space-y-3">
        <CommercialQuestions report={result.commercial} />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Clarification questions</h3>
          <CopyButton text={questionsText} label="Copy questions" />
        </div>

        {result.questions.length === 0 ? (
          <p className="text-sm text-muted">No open project questions.</p>
        ) : (
          <div className="grid gap-3 xl:grid-cols-2">
            {result.questions.map((q) => (
              <div
                key={q.id}
                id={`question-${q.id}`}
                className={
                  focusId === q.id
                    ? "answer-field border border-ink bg-surface p-3"
                    : "answer-field border border-line bg-surface p-3"
                }
              >
                <div className="mb-1.5 flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-[0.12em] text-muted">
                  <span>P{q.priority}</span>
                  <span>{q.addresses}</span>
                  {plan?.question_ids.includes(q.id) && (
                    <span className="text-ink">priority ask</span>
                  )}
                </div>
                <p className="text-sm">{q.question}</p>
                <label className="sr-only" htmlFor={`answer-${q.id}`}>
                  Answer for {q.question}
                </label>
                <textarea
                  id={`answer-${q.id}`}
                  value={replyAnswers[q.id] ?? ""}
                  readOnly={loading}
                  onChange={(e) =>
                    dispatch({
                      type: "SET_REPLY_ANSWER",
                      questionId: q.id,
                      answer: e.target.value,
                    })
                  }
                  onFocus={() => setFocusId(q.id)}
                  placeholder="Client answer…"
                  rows={2}
                  className="mt-2 w-full border border-line bg-paper p-2 text-base sm:text-sm outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
                />
              </div>
            ))}
          </div>
        )}

        {priorityTerms.length > 0 && (
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4 shrink-0 accent-brand"
              checked={includeCommercial}
              onChange={(e) => {
                setIncludeCommercial(e.target.checked);
                setMessage(null);
              }}
            />
            Include {priorityTerms.length} commercial{" "}
            {priorityTerms.length === 1 ? "question" : "questions"} in the
            client message · {priorityTerms.map((t) => t.title).join(", ")}
          </label>
        )}
        <div className="answer-actions sticky bottom-0 grid grid-cols-[1fr_1.3fr] gap-2 border-t border-line bg-paper py-2 sm:flex">
          <button
            type="button"
            disabled={
              loading ||
              stale ||
              !Object.values(replyAnswers).some((answer) => answer.trim())
            }
            onClick={async (event) => {
              const button = event.currentTarget;
              await submitReplies();
              if (button.isConnected) focusWorkspace();
            }}
            className="inline-flex min-h-11 items-center justify-center gap-2 border border-brand bg-brand px-2 py-2 text-sm font-medium text-paper transition-colors enabled:hover:bg-brand-hover disabled:opacity-50 sm:px-5"
          >
            {loading ? (
              <>
                <CircleNotch size={18} className="animate-spin" />
                Applying…
              </>
            ) : (
              <>Apply answers</>
            )}
          </button>
          <button
            type="button"
            disabled={
              loading ||
              composeLoading ||
              stale ||
              (!result.questions.length &&
                (!includeCommercial || !priorityTerms.length))
            }
            onClick={() => void composeMessage()}
            className="inline-flex min-h-11 items-center justify-center gap-2 border border-line px-2 text-sm enabled:hover:border-ink disabled:opacity-50 sm:px-4"
          >
            {composeLoading ? (
              <CircleNotch size={16} className="animate-spin" />
            ) : null}
            Compose client message
          </button>
        </div>

        {composeError && (
          <p role="alert" className="flex gap-2 border border-line p-3 text-sm">
            <WarningCircle size={18} className="shrink-0" />
            {composeError}
          </p>
        )}

        {composer && (
          <div className="space-y-2">
            <textarea
              readOnly
              id="client-message"
              aria-label="Client message"
              value={composer}
              rows={8}
              className="w-full border border-line bg-surface p-3 font-mono text-xs"
            />
            <div className="flex flex-wrap gap-2">
              <CopyButton text={composer} label="Copy message" />
              <button
                type="button"
                onClick={() => {
                  const blob = new Blob([composer], { type: "text/plain" });
                  downloadBlob(blob, "briefready-client-message.txt");
                }}
                className="min-h-11 cursor-pointer border border-line px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
              >
                Download .txt
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
