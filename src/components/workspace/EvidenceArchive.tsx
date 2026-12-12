import { evidenceCorpus } from "@/core/evidence/corpus";
import { verifyOffsets } from "@/core/evidence/verify-quote";
import { EvidencePane } from "./EvidencePane";
import { useWorkspace } from "./WorkspaceStore";
import { isAnalysisStale } from "./workspace-state";

export function EvidenceArchive() {
  const { state } = useWorkspace();
  const { activeReq } = state;
  const result = isAnalysisStale(state) ? null : state.result;
  const text = result ? evidenceCorpus(result) : state.request;
  const verified =
    activeReq?.source_start != null && activeReq.source_end != null
      ? verifyOffsets(
          text,
          activeReq.source_start,
          activeReq.source_end,
          activeReq.source_quote,
        )
      : null;
  const span = verified?.ok ? verified.span : null;

  return (
    <aside
      id="source-archive"
      tabIndex={-1}
      aria-labelledby="archive-title"
      className="min-w-0 self-start border-t-2 border-ink bg-surface lg:sticky lg:top-24"
    >
      <div className="border-x border-line px-4 py-3">
        <h2 id="archive-title" className="font-display text-2xl">
          Source evidence
        </h2>
        <p className="mt-1 text-sm text-muted">
          {activeReq
            ? activeReq.title
            : result
              ? state.stage === "analyse"
                ? "Select a requirement to see the exact quote."
                : "Original request and any client replies."
              : "Your request will appear here as you type."}
        </p>
      </div>
      {text && <EvidencePane text={text} highlight={span} />}
      {activeReq && (
        <div className="space-y-2 border border-line p-3">
          <p role="status" className="font-mono text-xs text-muted">
            {span
              ? `Source characters ${span.start}–${span.end}`
              : "No verified source passage for this entry."}
          </p>
          {state.stage === "analyse" && (
            <button
              type="button"
              className="min-h-11 text-sm underline"
              onClick={() => {
                const row = document.getElementById(`ledger-${activeReq.id}`);
                const target = row ?? document.getElementById("ledger-title");
                target?.focus({ preventScroll: true });
                target?.scrollIntoView({ block: "center" });
              }}
            >
              Back to ledger
            </button>
          )}
        </div>
      )}
    </aside>
  );
}
