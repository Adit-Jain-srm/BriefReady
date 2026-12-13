"use client";

import { focusWorkspace } from "./focus";

import { Suspense, useCallback, useEffect, useRef, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { WORKSPACE_STAGES } from "@/lib/stages";
import { ArrowRight, Trash } from "@phosphor-icons/react";
import { SfxMuteToggle } from "@/components/SfxMuteToggle";
import { Brand } from "@/components/Brand";
import type { DraftV2, WorkspaceStage } from "@/lib/storage";
import { EvidenceArchive } from "./EvidenceArchive";
import { StageRail } from "./StageRail";
import { WorkspaceProvider, useWorkspace } from "./WorkspaceStore";
import { parseStageParam, isAnalysisStale } from "./workspace-state";
import { AnalyseStage } from "./stages/AnalyseStage";
import { ProtectStage } from "./stages/ProtectStage";
import { ResolveStage } from "./stages/ResolveStage";
import { BriefStage } from "./stages/BriefStage";

type ShellProps = { projectsAvailable?: boolean; privateDraft?: DraftV2; controls?: ReactNode };

function WorkspaceInner({ projectsAvailable, privateDraft, controls }: ShellProps) {
  const searchParams = useSearchParams();
  const { state, dispatch, clearAll } = useWorkspace();
  const stageParam = searchParams.get("stage");
  const canReview =
    !state.importing && state.result !== null && !isAnalysisStale(state);
  const stageIndex = WORKSPACE_STAGES.findIndex(
    (stage) => stage.id === state.stage,
  );
  const next = WORKSPACE_STAGES[stageIndex + 1];
  const previousStage = useRef(state.stage);
  const answerTarget = useRef<string | null>(null);

  const navigateStage = useCallback(
    (stage: WorkspaceStage) => {
      const url = new URL(window.location.href);
      if (url.searchParams.get("stage") !== stage) {
        url.searchParams.set("stage", stage);
        window.history.pushState(null, "", url);
      }
      dispatch({ type: "SET_STAGE", stage });
    },
    [dispatch],
  );

  function resolve(id?: string) {
    answerTarget.current = id ?? null;
    navigateStage("resolve");
  }

  useEffect(() => {
    if (!state.hydrated) return;
    const url = new URL(window.location.href);
    // Next schedules search-param notifications. Use the latest URL after a rapid click.
    const explicitStage = url.searchParams.get("stage");
    const requested = explicitStage
      ? parseStageParam(explicitStage)
      : state.stage;
    const stage = canReview ? requested : "analyse";
    if (explicitStage !== stage) {
      url.searchParams.set("stage", stage);
      window.history.replaceState(null, "", url);
    }
    if (state.stage !== stage) dispatch({ type: "SET_STAGE", stage });
  }, [stageParam, state.hydrated, canReview, state.stage, dispatch]);

  useEffect(() => {
    if (previousStage.current === state.stage) return;
    previousStage.current = state.stage;
    const target = answerTarget.current;
    answerTarget.current = null;
    if (target && state.stage === "resolve") {
      const details = document.querySelector<HTMLDetailsElement>(
        "#commercial-answers",
      );
      const field = document.getElementById("answer-" + target);
      if (details && field) {
        details.open = true;
        field.focus({ preventScroll: true });
        field.scrollIntoView({ block: "center", behavior: "instant" });
        return;
      }
    }
    focusWorkspace();
  }, [state.stage]);

  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-line bg-paper">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-2 px-4 py-2 md:px-6 md:py-3">
          <div className="flex items-center gap-4">
            {privateDraft ? (
              // Use document navigation so unsaved edits trigger the same warning as My projects.
              <a href="/app/projects" className="inline-flex min-h-11 items-center hover:underline"><Brand /></a>
            ) : (
              <Link href="/" className="inline-flex min-h-11 items-center hover:underline"><Brand /></Link>
            )}
            <h1 className="sr-only sm:not-sr-only sm:border-l sm:border-line sm:pl-4 sm:text-sm sm:text-muted">
              Project workspace
            </h1>
          </div>
          <div className="flex items-center gap-1 whitespace-nowrap sm:gap-3">
            {projectsAvailable && (
              <Link href="/app/projects" prefetch={false} className="inline-flex min-h-11 items-center px-1 text-sm font-bold text-brand hover:underline">
                Projects
              </Link>
            )}
            <SfxMuteToggle />
            {!privateDraft && <button
              type="button"
              disabled={state.importing}
              onClick={() => {
                if (
                  typeof window !== "undefined" &&
                  !window.confirm(
                    "Clear the workspace? Request, ledger, and drafts will be discarded.",
                  )
                ) {
                  return;
                }
                clearAll();
              }}
              className="inline-flex min-h-11 items-center gap-1.5 border border-line px-3 py-2 text-sm text-muted transition hover:border-ink hover:text-ink active:scale-[0.98]"
            >
              <Trash size={16} />
              Clear
            </button>}
          </div>
        </div>
      </header>
      {controls}

      <StageRail onNavigate={navigateStage} />

      {state.toast && (
        <div className="border-b border-line bg-surface">
          <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-3 px-4 py-2 text-sm md:px-6">
            <p role="status">{state.toast}</p>
            <button
              type="button"
              className="text-muted underline"
              onClick={() => dispatch({ type: "SET_TOAST", toast: null })}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main
        id="workspace-content"
        data-frequent={state.stageChanges >= 3}
        tabIndex={-1}
        aria-label={WORKSPACE_STAGES[stageIndex].label}
        className="mx-auto grid w-full max-w-[1400px] flex-1 grid-cols-1 gap-6 px-4 py-5 focus:outline-none md:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,24rem)]"
      >
        <div className="min-w-0">
          <div key={state.stage} className="workspace-stage-enter min-w-0">
            {state.stage === "analyse" && <AnalyseStage onResolve={resolve} />}
            {state.stage === "protect" && <ProtectStage />}
            {state.stage === "resolve" && <ResolveStage />}
            {state.stage === "brief" && <BriefStage onResolve={resolve} />}
            {canReview && next && (
              <div className="mt-6 flex justify-end border-t border-line pt-4">
                <button
                  type="button"
                  onClick={() => navigateStage(next.id)}
                  className="inline-flex min-h-11 items-center gap-3 bg-ink px-4 text-sm text-paper hover:opacity-90"
                >
                  Continue to {next.label} <ArrowRight aria-hidden size={16} />
                </button>
              </div>
            )}
          </div>
        </div>

        <EvidenceArchive />
      </main>

      <footer className="mt-auto border-t border-line">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs text-muted md:px-6">
          <span>
            LLM proposes · Verification engine decides · You retain final
            control
          </span>
          <span>{privateDraft ? "Private project · Save changes to keep edits" : "Guest draft · Saved in this browser"}</span>
        </div>
      </footer>
    </div>
  );
}

export function WorkspaceShell(props: ShellProps) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center text-sm text-muted">
          Loading workspace…
        </div>
      }
    >
      <WorkspaceShellWithParams {...props} />
    </Suspense>
  );
}

function WorkspaceShellWithParams(props: ShellProps) {
  const searchParams = useSearchParams();
  const initialStage = parseStageParam(searchParams.get("stage"));
  return (
    <WorkspaceProvider initialStage={initialStage} privateDraft={props.privateDraft}>
      <WorkspaceInner {...props} />
    </WorkspaceProvider>
  );
}
