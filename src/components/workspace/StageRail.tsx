"use client";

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

  return (
    <nav aria-label="Workflow stages" className="border-b border-line">
      <ol className="mx-auto grid max-w-[1400px] grid-cols-2 gap-1 px-4 sm:grid-cols-4 md:px-6">
        {WORKSPACE_STAGES.map((s) => {
          const active = state.stage === s.id;
          return (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => onNavigate(s.id)}
                aria-current={active ? "step" : undefined}
                className={cn(
                  "flex w-full flex-col items-start gap-0.5 border-b-2 px-2 py-3 text-left transition-colors",
                  active
                    ? "border-brand text-ink"
                    : "border-transparent text-muted hover:text-ink",
                )}
              >
                <span
                  className={cn(
                    "font-mono text-[10px] tracking-[0.16em]",
                    active && "text-brand",
                  )}
                >
                  {s.num}
                </span>
                <span className="text-sm font-semibold tracking-tight">
                  {s.label}
                </span>
                <span className="text-[11px] text-muted">{s.blurb}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
