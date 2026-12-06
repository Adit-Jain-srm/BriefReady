"use client";

import { Suspense, useCallback, useEffect, useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Trash } from "@phosphor-icons/react";
import { SfxMuteToggle } from "@/components/SfxMuteToggle";
import type { WorkspaceStage } from "@/lib/storage";
import { EvidencePane } from "./EvidencePane";
import { StageRail } from "./StageRail";
import {
  WorkspaceProvider,
  parseStageParam,
  useWorkspace,
} from "./WorkspaceStore";
import { AnalyseStage } from "./stages/AnalyseStage";
import { ProtectStage } from "./stages/ProtectStage";
import { ResolveStage } from "./stages/ResolveStage";
import { BriefStage } from "./stages/BriefStage";

function WorkspaceInner() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { state, dispatch, setStage, registerNavigate, clearAll } =
    useWorkspace();

  const stageFromUrl = parseStageParam(searchParams.get("stage"));

  const navigateStage = useCallback(
    (stage: WorkspaceStage) => {
      setStage(stage);
      const params = new URLSearchParams(searchParams.toString());
      params.set("stage", stage);
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [pathname, router, searchParams, setStage],
  );

  useEffect(() => {
    registerNavigate(navigateStage);
  }, [registerNavigate, navigateStage]);

  useEffect(() => {
    if (!state.hydrated) return;
    if (state.stage !== stageFromUrl) {
      setStage(stageFromUrl);
    }
    // Only sync FROM url when search changes
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional url→store sync
  }, [stageFromUrl, state.hydrated]);

  const highlight = useMemo(() => {
    const req = state.activeReq;
    if (!req || req.source_start == null || req.source_end == null) return null;
    return { start: req.source_start, end: req.source_end };
  }, [state.activeReq]);

  const evidenceText =
    state.result?.original_request ?? state.request ?? "";

  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-4 px-4 py-4 md:px-6">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-muted">
              BriefReady
            </p>
            <h1 className="text-lg font-semibold tracking-tight md:text-xl">
              From vague requests to verified expectations
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <SfxMuteToggle />
            <button
              type="button"
              onClick={clearAll}
              className="inline-flex min-h-11 items-center gap-1.5 border border-line px-3 py-2 text-sm text-muted transition hover:border-ink hover:text-ink active:scale-[0.98]"
            >
              <Trash size={16} />
              Clear
            </button>
          </div>
        </div>
      </header>

      <StageRail onNavigate={navigateStage} />

      {state.toast && (
        <div className="border-b border-line bg-surface">
          <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-3 px-4 py-2 text-sm md:px-6">
            <p>{state.toast}</p>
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

      <main className="mx-auto grid w-full max-w-[1400px] flex-1 gap-6 px-4 py-6 md:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,22rem)]">
        <div className="min-w-0">
          {state.stage === "analyse" && <AnalyseStage />}
          {state.stage === "protect" && <ProtectStage />}
          {state.stage === "resolve" && <ResolveStage />}
          {state.stage === "brief" && <BriefStage />}
        </div>

        <aside className="flex flex-col gap-2 lg:sticky lg:top-4 lg:self-start">
          <h2 className="text-sm font-semibold tracking-tight">Evidence</h2>
          <p className="text-xs text-muted">
            Original request — immutable while you edit generated artefacts.
          </p>
          {evidenceText.trim() ? (
            <EvidencePane text={evidenceText} highlight={highlight} />
          ) : (
            <div className="border border-dashed border-line p-4 text-sm text-muted">
              Request text appears here after capture.
            </div>
          )}
          {state.activeReq && (
            <p className="text-xs text-muted">
              Highlighting “{state.activeReq.title}”
            </p>
          )}
        </aside>
      </main>

      <footer className="mt-auto border-t border-line">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs text-muted md:px-6">
          <span>
            LLM proposes · Verification engine decides · You retain final
            control
          </span>
          <span>No account · Drafts stay in this browser</span>
        </div>
      </footer>
    </div>
  );
}

export function WorkspaceShell() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center text-sm text-muted">
          Loading workspace…
        </div>
      }
    >
      <WorkspaceShellWithParams />
    </Suspense>
  );
}

function WorkspaceShellWithParams() {
  const searchParams = useSearchParams();
  const initialStage = parseStageParam(searchParams.get("stage"));
  return (
    <WorkspaceProvider initialStage={initialStage}>
      <WorkspaceInner />
    </WorkspaceProvider>
  );
}
