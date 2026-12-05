/**
 * Impact-weighted readiness on the fixed gap taxonomy (not dynamic finding counts).
 */

import type { GapRadarCell } from "@/core/domain";

const WEIGHT: Record<GapRadarCell["coverage"], number> = {
  confirmed: 3,
  excluded: 3, // decided
  unclear: 0,
  missing: 0,
};

const IMPACT: Record<string, number> = {
  deliverable: 3,
  feature: 3,
  timeline: 3,
  budget: 3,
  acceptance: 3,
  pages: 2,
  content: 2,
  responsibility: 2,
  constraint: 2,
  design: 1,
  audience: 1,
};

export interface ReadinessScore {
  score: number;
  band: "not_ready" | "needs_clarification" | "ready_to_plan";
  confirmed_weight: number;
  total_weight: number;
  open_labels: string[];
}

export function scoreReadiness(gaps: GapRadarCell[]): ReadinessScore {
  let confirmed = 0;
  let total = 0;
  const open_labels: string[] = [];

  for (const g of gaps) {
    const impact = IMPACT[g.category] ?? 1;
    total += impact * 3; // max points per cell
    confirmed += impact * WEIGHT[g.coverage];
    if (g.coverage === "missing" || g.coverage === "unclear") {
      open_labels.push(g.label);
    }
  }

  const score = total === 0 ? 0 : Math.round((confirmed / total) * 100);
  const band =
    score < 40
      ? "not_ready"
      : score < 75
        ? "needs_clarification"
        : "ready_to_plan";

  return { score, band, confirmed_weight: confirmed, total_weight: total, open_labels };
}
