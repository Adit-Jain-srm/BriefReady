import { CopyButton } from "@/components/CopyButton";
import {
  checkCommercialAnswer,
  MAX_ANSWER,
  type CommercialReport,
} from "@/core/commercial/evaluate";
import { commercialQuestionsText, openTerms } from "@/core/commercial/summary";
import { TermQuotes } from "./CommercialRadar";
import { useWorkspace } from "./WorkspaceStore";

export function CommercialQuestions({ report }: { report: CommercialReport }) {
  const { state, dispatch } = useWorkspace();
  const questions = openTerms(report);
  if (!questions.length)
    return (
      <p role="status" className="border-l-2 border-brand pl-3 text-sm">
        All {report.stated} commercial terms have wording to review in the
        brief.
      </p>
    );
  return (
    <details id="commercial-answers" className="border border-line bg-surface">
      <summary className="min-h-11 px-4 py-3 font-medium">
        Commercial questions · {report.open} open · {report.urgent} high
        priority
      </summary>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line p-3">
        <p className="max-w-md text-sm text-muted">
          Record the client’s decision for each term. Only specific answers
          update the radar. Earlier wording stays available in Analyse.
        </p>
        <CopyButton
          label="Copy commercial questions"
          text={commercialQuestionsText(report)}
        />
      </div>
      <div className="grid gap-px border-t border-line bg-line xl:grid-cols-2">
        {questions.map((term) => {
          const text = state.replyAnswers[term.question_id] ?? "";
          const unclear = Boolean(
            text.trim() && !checkCommercialAnswer(term.id, text.trim()),
          );
          return (
            <div
              key={term.id}
              className="group answer-field space-y-2 bg-surface p-4 text-sm focus-within:shadow-[inset_3px_0_var(--brand)]"
            >
              <div className="flex flex-wrap justify-between gap-2">
                <span className="font-semibold">{term.title}</span>
                <span className="font-mono text-xs text-muted">
                  P{term.priority} · {term.status}
                </span>
              </div>
              <TermQuotes term={term} />
              <p className="text-muted">{term.impact}</p>
              <label className="block" htmlFor={`answer-${term.question_id}`}>
                {term.question}
              </label>
              <textarea
                id={`answer-${term.question_id}`}
                value={text}
                aria-describedby={unclear ? "note-" + term.id : undefined}
                maxLength={MAX_ANSWER}
                readOnly={state.loading}
                onChange={(e) =>
                  dispatch({
                    type: "SET_REPLY_ANSWER",
                    questionId: term.question_id,
                    answer: e.target.value,
                  })
                }
                placeholder="Client decision…"
                rows={2}
                className="w-full scroll-mt-44 border border-line bg-paper p-2 text-base sm:text-sm"
              />
              {unclear && (
                <p
                  className="text-sm text-danger group-focus-within:hidden"
                  id={"note-" + term.id}
                >
                  Still open. Include the client’s specific decision for{" "}
                  {term.title.toLowerCase()}.
                </p>
              )}
            </div>
          );
        })}
      </div>
    </details>
  );
}
