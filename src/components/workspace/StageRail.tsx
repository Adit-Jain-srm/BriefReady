"use client";

import { cn } from "@/lib/utils";
import type { WorkspaceStage } from "@/lib/storage";
import { useWorkspace } from "./WorkspaceStore";

const STAGES: {
  id: WorkspaceStage;
  num: string;
  label: string;
  blurb: string;
}[] = [
  { id: "analyse", num: "01", label: "Analyse", blurb: "Extract and verify" },
  { id: "protect", num: "02", label: "Protect", blurb: "Compare and preserve scope" },
  { id: "resolve", num: "03", label: "Resolve", blurb: "Ask and resolve" },
  { id: "brief", num: "04", label: "Brief", blurb: "Plan and deliver" },
];

export function StageRail({
  onNavigate,
}: {
  onNavigate: (stage: WorkspaceStage) => void;
}) {
  const { state } = useWorkspace();

  return (
    <nav aria-label="Workflow stages" className="border-b border-line">
      <ol className="mx-auto flex max-w-[1400px] flex-wrap gap-1 px-4 md:px-6">
        {STAGES.map((s) => {
          const active = state.stage === s.id;
          return (
            <li key={s.id} className="flex-1 min-w-[8rem]">
              <button
                type="button"
                onClick={() => onNavigate(s.id)}
                aria-current={active ? "step" : undefined}
                className={cn(
                  "flex w-full flex-col items-start gap-0.5 border-b-2 px-2 py-3 text-left transition",
                  active
                    ? "border-ink text-ink"
                    : "border-transparent text-muted hover:text-ink",
                )}
              >
                <span className="font-mono text-[10px] tracking-[0.16em]">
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
