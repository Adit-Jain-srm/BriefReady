import { SourcePages } from "./SourcePages";
import { assembleEvidence } from "@/core/evidence/sources";
import { evidenceCorpus } from "@/core/evidence/corpus";
import { verifyOffsets } from "@/core/evidence/verify-quote";
import { EvidencePane } from "./EvidencePane";
import { useWorkspace } from "./WorkspaceStore";
import { isAnalysisStale } from "./workspace-state";

export function EvidenceArchive() {
  const { state, dispatch } = useWorkspace();
  const { activeReq } = state;
  const result = isAnalysisStale(state) ? null : state.result;
  const input = assembleEvidence(state.request, state.sources);
  const text = result ? evidenceCorpus(result) : input.text;
  const pages = result?.source_pages ?? input.pages;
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
      {pages.length ? (
        <SourcePages
          key={activeReq?.id ?? "all"}
          pages={pages}
          text={text}
          active={activeReq}
        />
      ) : (
        text && <EvidencePane text={text} highlight={span} />
      )}
      {activeReq && (
        <div className="space-y-2 border border-line p-3">
          {!pages.length && (
            <p role="status" className="font-mono text-xs text-muted">
              {span
                ? `Source characters ${span.start}–${span.end}`
                : "No verified source passage for this entry."}
            </p>
          )}
          {pages.length > 0 && (
            <button
              type="button"
              className="mr-4 min-h-11 text-sm font-medium text-brand underline"
              onClick={() => {
                dispatch({ type: "SET_ACTIVE_REQ", req: null });
                document.getElementById("source-archive")?.focus();
              }}
            >
              Browse all sources
            </button>
          )}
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
