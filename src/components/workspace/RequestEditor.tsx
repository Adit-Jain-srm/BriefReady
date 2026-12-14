import { CircleNotch, WarningCircle } from "@phosphor-icons/react";
import { SourceIntake } from "@/components/SourceIntake";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { assembleEvidence, MAX_EVIDENCE_CHARS } from "@/core/evidence/sources";
import { MAX_REQUEST_CHARS, MIN_REQUEST_CHARS } from "@/core/domain/schemas";
import { SAMPLE_DETAILED, SAMPLE_REQUEST } from "@/lib/samples";
import { cn } from "@/lib/utils";
import { useWorkspace } from "./WorkspaceStore";
import { isAnalysisStale } from "./workspace-state";

export function RequestEditor() {
  const pathname = usePathname();
  const { state, dispatch, analyse } = useWorkspace();
  const { request, loading, streamStage } = state;
  const { sources, importing } = state;
  const len = assembleEvidence(request, sources).text.length;
  const max = sources.length ? MAX_EVIDENCE_CHARS : MAX_REQUEST_CHARS;
  const tooShort = !sources.length && len < MIN_REQUEST_CHARS;
  const tooLong = len > max || request.trim().length > MAX_REQUEST_CHARS;
  const locked = !state.hydrated || loading;
  const disabled = locked || importing || tooShort || tooLong;
  const analysisStale = isAnalysisStale(state);

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-display text-3xl">Capture request</h2>
          <p className="text-sm text-muted">
            Paste a message or add documents and screenshots in chronological
            order.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={locked}
            className="sample-ink min-h-11 text-xs text-muted underline-offset-2 hover:text-ink hover:underline"
            onClick={() =>
              dispatch({ type: "SET_REQUEST", request: SAMPLE_REQUEST })
            }
          >
            Sample
          </button>
          <button
            type="button"
            disabled={locked}
            className="sample-ink min-h-11 text-xs text-muted underline-offset-2 hover:text-ink hover:underline"
            onClick={() =>
              dispatch({ type: "SET_REQUEST", request: SAMPLE_DETAILED })
            }
          >
            Detailed
          </button>
        </div>
      </div>

      {pathname === "/app" && (
        <Link href="/demo" className="w-fit text-sm font-semibold text-brand underline underline-offset-4">
          Try the complete demo in a separate workspace
        </Link>
      )}
      <textarea
        value={request}
        disabled={!state.hydrated}
        readOnly={loading}
        onChange={(e) =>
          dispatch({ type: "SET_REQUEST", request: e.target.value })
        }
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
            e.preventDefault();
            if (!disabled) {
              void analyse();
            }
          }
        }}
        placeholder="Paste the client email or chat request…"
        rows={5}
        className="w-full resize-y border border-line bg-surface p-4 text-base leading-relaxed outline-none placeholder:text-muted/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        aria-label="Project request"
        aria-describedby="analyse-request-hint"
      />
      <p id="analyse-request-hint" className="text-xs text-muted">
        Press Ctrl or ⌘ + Enter to analyse.
      </p>
      <SourceIntake
        files={sources}
        hasText={!!request.trim()}
        onChange={(value) => dispatch({ type: "SET_SOURCES", sources: value })}
        disabled={locked}
        setBusy={(value) =>
          dispatch({ type: "SET_IMPORTING", importing: value })
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <p
            className={cn(
              "text-xs tabular-nums text-muted",
              (tooShort || tooLong) && "text-ink",
            )}
          >
            {len.toLocaleString()} / {max.toLocaleString()} chars
            {tooShort && len ? ` · min ${MIN_REQUEST_CHARS}` : ""}
            {tooLong &&
              (request.trim().length > MAX_REQUEST_CHARS
                ? " · Shorten the pasted text to 20,000 characters."
                : " · Remove a file to fit the limit.")}
          </p>
        </div>
        <button
          type="button"
          disabled={disabled}
          title={
            loading
              ? (streamStage?.label ?? "Analysing…")
              : tooShort
                ? `Enter at least ${MIN_REQUEST_CHARS} characters`
                : tooLong
                  ? `Request exceeds ${max.toLocaleString()} characters`
                  : "Run streaming analyse"
          }
          onClick={() => void analyse()}
          className="inline-flex min-h-11 items-center gap-2 rounded-[2px] border border-brand bg-brand px-5 py-2.5 text-sm font-medium text-paper transition enabled:hover:border-brand-hover enabled:hover:bg-brand-hover enabled:active:scale-[0.98] focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-40"
        >
          {loading ? (
            <>
              <CircleNotch size={18} className="analyse-stream__spin" />
              {streamStage?.label ?? "Analysing…"}
            </>
          ) : (
            <>Analyse request</>
          )}
        </button>
      </div>

      {analysisStale && (
        <p
          role="status"
          className="flex items-start gap-2 border border-line bg-surface p-3 text-sm"
        >
          <WarningCircle size={18} className="mt-0.5 shrink-0" />
          The request changed. Analyse it again to update the ledger and unlock
          the other stages.
        </p>
      )}
    </section>
  );
}
