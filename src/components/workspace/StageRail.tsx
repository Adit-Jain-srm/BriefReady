"use client";

import { isAnalysisStale } from "./workspace-state";

import { useRef } from "react";
import { cn } from "@/lib/utils";
import type { WorkspaceStage } from "@/lib/storage";
import { WORKSPACE_STAGES } from "@/lib/stages";
import { useWorkspace } from "./WorkspaceStore";

export function StageRail({
  onNavigate,
}: {
  onNavigate: (stage: WorkspaceStage) => void;
}) {
  const { state } = useWorkspace();
  const stale = isAnalysisStale(state);
  const hasLedger = state.result != null;
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const isBlocked = (stage: WorkspaceStage) => {
    const needsLedger = stage !== "analyse";
    return (needsLedger && !hasLedger) || (needsLedger && stale);
  };

  const focusRelative = (fromIndex: number, delta: number) => {
    const stageCount = WORKSPACE_STAGES.length;
    let index = fromIndex;
    for (let step = 0; step < stageCount; step++) {
      index = (index + delta + stageCount) % stageCount;
      if (!isBlocked(WORKSPACE_STAGES[index]!.id)) {
        buttonRefs.current[index]?.focus();
        return;
      }
    }
  };

  const activeIndex = Math.max(
    0,
    WORKSPACE_STAGES.findIndex((stage) => stage.id === state.stage),
  );
  const playheadPct = ((activeIndex + 1) / WORKSPACE_STAGES.length) * 100;

  return (
    <nav
      aria-label="Workflow stages"
      className="stage-rail sticky top-0 z-20 border-b border-line bg-paper"
    >
      <ol className="mx-auto grid max-w-[1400px] grid-cols-4 gap-1 px-2 sm:px-4 md:px-6">
        {WORKSPACE_STAGES.map((stage, index) => {
          const active = state.stage === stage.id;
          const blocked = isBlocked(stage.id);
          const blurb = blocked
            ? !hasLedger
              ? "Analyse first"
              : "Re-analyse first"
            : stage.blurb;

          return (
            <li key={stage.id}>
              <button
                ref={(element) => {
                  buttonRefs.current[index] = element;
                }}
                type="button"
                disabled={blocked}
                tabIndex={blocked ? -1 : 0}
                onClick={() => {
                  if (!blocked) onNavigate(stage.id);
                }}
                onKeyDown={(event) => {
                  if (event.key === "ArrowRight" || event.key === "ArrowDown") {
                    event.preventDefault();
                    focusRelative(index, 1);
                  } else if (
                    event.key === "ArrowLeft" ||
                    event.key === "ArrowUp"
                  ) {
                    event.preventDefault();
                    focusRelative(index, -1);
                  } else if (event.key === "Home") {
                    event.preventDefault();
                    for (
                      let stageIndex = 0;
                      stageIndex < WORKSPACE_STAGES.length;
                      stageIndex++
                    ) {
                      if (!isBlocked(WORKSPACE_STAGES[stageIndex]!.id)) {
                        buttonRefs.current[stageIndex]?.focus();
                        return;
                      }
                    }
                  } else if (event.key === "End") {
                    event.preventDefault();
                    for (
                      let stageIndex = WORKSPACE_STAGES.length - 1;
                      stageIndex >= 0;
                      stageIndex--
                    ) {
                      if (!isBlocked(WORKSPACE_STAGES[stageIndex]!.id)) {
                        buttonRefs.current[stageIndex]?.focus();
                        return;
                      }
                    }
                  }
                }}
                aria-current={active ? "step" : undefined}
                title={
                  blocked
                    ? !hasLedger
                      ? "Run Analyse before leaving this stage"
                      : "Request changed; re-analyse to unlock this stage"
                    : undefined
                }
                className={cn(
                  "stage-rail__btn flex w-full flex-col items-start gap-0.5 border-b-2 px-2 py-2 text-left transition-[color,border-color,background-color] duration-200 sm:px-3",
                  active
                    ? "stage-rail__btn--active border-brand text-brand"
                    : blocked
                      ? "cursor-not-allowed border-transparent text-muted"
                      : "border-transparent text-muted hover:text-ink",
                )}
              >
                <span className="font-mono text-[10px] tracking-[0.16em]">
                  {stage.num}
                </span>
                <span className="text-sm font-semibold tracking-tight">
                  {stage.label}
                </span>
                <span className="hidden text-[11px] text-muted sm:block">
                  {blurb}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <div
        className="mx-auto h-px max-w-[1400px] bg-line px-4 md:px-6"
        aria-hidden
      >
        <div
          className="stage-rail__playhead h-px origin-left bg-brand transition-transform duration-300 ease-out"
          style={{ transform: `scaleX(${playheadPct / 100})` }}
        />
      </div>
    </nav>
  );
}
