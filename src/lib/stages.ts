import type { WorkspaceStage } from "@/lib/storage";

export type StageMeta = {
  id: WorkspaceStage;
  num: string;
  label: string;
  blurb: string;
  summary: string;
};

/** Canonical UI order — Analyse → Resolve → Brief → Protect */
export const WORKSPACE_STAGES: readonly StageMeta[] = [
  {
    id: "analyse",
    num: "01",
    label: "Analyse",
    blurb: "Extract and verify",
    summary:
      "Understand the request. Extract requirements, verify evidence, identify ambiguities and detect missing decisions.",
  },
  {
    id: "resolve",
    num: "02",
    label: "Resolve",
    blurb: "Ask and confirm",
    summary:
      "Ask the client questions, process replies, resolve conflicts and establish confirmed expectations.",
  },
  {
    id: "brief",
    num: "03",
    label: "Brief",
    blurb: "Plan and deliver",
    summary:
      "Generate the editable project brief, deliverables checklist, acceptance criteria and traceable work pack.",
  },
  {
    id: "protect",
    num: "04",
    label: "Protect",
    blurb: "Sign and compare",
    summary:
      "Create a signed scope snapshot, compare future requests against the agreed baseline and identify scope changes and their impact.",
  },
] as const;

export function workspaceStageOrder(): WorkspaceStage[] {
  return WORKSPACE_STAGES.map((s) => s.id);
}
