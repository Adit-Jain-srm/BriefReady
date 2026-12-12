/**
 * Scope Drift Detector — compare baseline vs revised analysis ledgers.
 */

import type { AnalysisResult, Requirement } from "@/core/domain";
import { scoreReadiness, type ReadinessScore } from "@/core/readiness/score";

export type DriftKind =
  | "added"
  | "removed"
  | "changed"
  | "clarified"
  | "conflicted"
  | "unchanged";

export interface DriftItem {
  kind: DriftKind;
  claim_key: string;
  before: Requirement | null;
  after: Requirement | null;
  note: string;
}

export interface DriftReport {
  baseline_request: string;
  revised_request: string;
  items: DriftItem[];
  readiness_before: ReadinessScore;
  readiness_after: ReadinessScore;
  summary: {
    added: number;
    removed: number;
    changed: number;
    clarified: number;
    conflicted: number;
    unchanged: number;
  };
}

function indexByClaim(reqs: Requirement[]): Map<string, Requirement> {
  const map = new Map<string, Requirement>();
  for (const r of reqs) {
    if (r.status === "missing" && r.claim_key.startsWith("missing:")) {
      // skip synthetic missing rows for drift of stated claims
      continue;
    }
    if (r.category === "ambiguity" || r.status === "superseded") continue;
    map.set(r.claim_key, r);
  }
  return map;
}

export function compareAnalyses(
  baseline: AnalysisResult,
  revised: AnalysisResult,
): DriftReport {
  const beforeMap = indexByClaim(baseline.requirements);
  const afterMap = indexByClaim(revised.requirements);
  const keys = new Set([...beforeMap.keys(), ...afterMap.keys()]);
  const items: DriftItem[] = [];

  for (const key of keys) {
    const before = beforeMap.get(key) ?? null;
    const after = afterMap.get(key) ?? null;

    if (!before && after) {
      items.push({
        kind: "added",
        claim_key: key,
        before: null,
        after,
        note: `Added: ${after.title}`,
      });
      continue;
    }
    if (before && !after) {
      items.push({
        kind: "removed",
        claim_key: key,
        before,
        after: null,
        note: `Removed: ${before.title}`,
      });
      continue;
    }
    if (before && after) {
      if (
        before.status !== "confirmed" &&
        after.status === "confirmed"
      ) {
        items.push({
          kind: "clarified",
          claim_key: key,
          before,
          after,
          note: `Clarified to Confirmed: ${after.title}`,
        });
      } else if (
        before.polarity !== after.polarity ||
        (before.status === "confirmed" && after.status === "excluded") ||
        (before.status === "excluded" && after.status === "confirmed")
      ) {
        items.push({
          kind: "conflicted",
          claim_key: key,
          before,
          after,
          note: `Polarity/status conflict on ${after.title}`,
        });
      } else if (
        before.title !== after.title ||
        before.status !== after.status ||
        before.source_quote !== after.source_quote
      ) {
        items.push({
          kind: "changed",
          claim_key: key,
          before,
          after,
          note: `Changed: ${before.title} → ${after.title} (${before.status} → ${after.status})`,
        });
      } else {
        items.push({
          kind: "unchanged",
          claim_key: key,
          before,
          after,
          note: `Unchanged: ${after.title}`,
        });
      }
    }
  }

  const summary = {
    added: items.filter((i) => i.kind === "added").length,
    removed: items.filter((i) => i.kind === "removed").length,
    changed: items.filter((i) => i.kind === "changed").length,
    clarified: items.filter((i) => i.kind === "clarified").length,
    conflicted: items.filter((i) => i.kind === "conflicted").length,
    unchanged: items.filter((i) => i.kind === "unchanged").length,
  };

  return {
    baseline_request: baseline.original_request,
    revised_request: revised.original_request,
    items,
    readiness_before: scoreReadiness(baseline.gaps),
    readiness_after: scoreReadiness(revised.gaps),
    summary,
  };
}
