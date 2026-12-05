"use client";

import { CheckCircle, CircleNotch, Copy, WarningCircle } from "@phosphor-icons/react";
import { copyText } from "@/lib/clipboard";
import { useWorkspace } from "../WorkspaceStore";

export function ResolveStage() {
  const { state, dispatch, submitReplies, chooseConflict } = useWorkspace();
  const { result, replyAnswers, loading, error, copied } = state;

  if (!result) {
    return (
      <div className="flex min-h-[16rem] items-center justify-center border border-dashed border-line p-8 text-sm text-muted">
        Analyse a request before resolving conflicts and clarifications.
      </div>
    );
  }

  const questionsText = result.questions
    .map((q, i) => `${i + 1}. ${q.question}`)
    .join("\n");

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-base font-semibold tracking-tight">
          Ask and resolve
        </h2>
        <p className="text-sm text-muted">
          Choose conflict sides, answer clarifications, then re-audit. Graph and
          composer arrive in later waves.
        </p>
      </div>

      {error && (
        <p role="alert" className="flex gap-2 border border-line p-3 text-sm">
          <WarningCircle size={18} className="shrink-0" />
          {error}
        </p>
      )}

      {result.conflicts.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-sm font-semibold">Conflicts</h3>
          {result.conflicts.map((c) => (
            <div key={c.id} className="border border-line bg-surface p-4">
              <p className="text-sm font-medium">{c.explanation}</p>
              <p className="mt-1 text-xs text-muted">
                Category {c.category}
                {c.chosen_side_index != null
                  ? ` · chosen side ${c.chosen_side_index} (${c.resolution})`
                  : " · open"}
              </p>
              <ul className="mt-3 space-y-2">
                {c.sides.map((side, idx) => (
                  <li key={side.requirement_id}>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => void chooseConflict(c.id, idx)}
                      className="flex min-h-11 w-full items-start gap-2 border border-line px-3 py-2 text-left text-sm transition hover:border-ink disabled:opacity-40"
                    >
                      <span className="font-mono text-xs text-muted">
                        {idx}
                      </span>
                      <span>
                        {side.title}
                        <span className="mt-0.5 block font-mono text-[12px] text-muted">
                          “{side.source_quote}”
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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Clarification questions</h3>
          <button
            type="button"
            onClick={async () => {
              const ok = await copyText(questionsText);
              if (ok) {
                dispatch({ type: "SET_COPIED", copied: "questions" });
                setTimeout(
                  () => dispatch({ type: "SET_COPIED", copied: null }),
                  1800,
                );
              }
            }}
            className="inline-flex min-h-11 items-center gap-1.5 border border-line px-3 text-sm hover:border-ink"
          >
            {copied === "questions" ? (
              <CheckCircle size={16} />
            ) : (
              <Copy size={16} />
            )}
            {copied === "questions" ? "Copied" : "Copy questions"}
          </button>
        </div>

        {result.questions.length === 0 ? (
          <p className="text-sm text-muted">No open questions.</p>
        ) : (
          result.questions.map((q) => (
            <div key={q.id} className="border border-line bg-surface p-3">
              <div className="mb-1.5 flex items-center gap-2 text-[11px] uppercase tracking-[0.12em] text-muted">
                <span>P{q.priority}</span>
                <span>{q.addresses}</span>
              </div>
              <p className="text-sm">{q.question}</p>
              <textarea
                value={replyAnswers[q.id] ?? ""}
                onChange={(e) =>
                  dispatch({
                    type: "SET_REPLY_ANSWER",
                    questionId: q.id,
                    answer: e.target.value,
                  })
                }
                placeholder="Client answer…"
                rows={2}
                className="mt-2 w-full border border-line bg-paper p-2 text-sm outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
              />
            </div>
          ))
        )}

        <button
          type="button"
          disabled={loading || result.questions.length === 0}
          onClick={() => void submitReplies()}
          className="inline-flex min-h-11 items-center gap-2 bg-ink px-5 py-2.5 text-sm font-medium text-paper disabled:opacity-40"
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
      </section>

      <div className="border border-dashed border-line p-4 text-sm text-muted">
        Dependency order, minimum clarification set, and client composer UI
        placeholders — core modules land in R3/X waves.
      </div>
    </div>
  );
}
