/**
 * Impact analysis for a revised brief.
 * Drift identifies claim-level changes; this module turns them into planning risk.
 */

import type { AnalysisResult, RequirementStatus } from "@/core/domain";
import {
  compareAnalyses,
  type DriftItem,
  type DriftKind,
  type DriftReport,
} from "@/core/drift/compare";

export type ImpactSeverity = "low" | "medium" | "high";

export type ImpactRiskCode =
  | "new_conflict"
  | "readiness_drop"
  | "readiness_band_drop"
  | "removed_confirmed_scope"
  | "confirmed_became_unresolved"
  | "scope_expansion"
  | "transitive_deliverable_block";

export interface ImpactChangedClaim {
  claim_key: string;
  kind: Exclude<DriftKind, "unchanged">;
  severity: ImpactSeverity;
  before_status: RequirementStatus | null;
  after_status: RequirementStatus | null;
  note: string;
}

export interface ImpactRiskFlag {
  code: ImpactRiskCode;
  severity: ImpactSeverity;
  message: string;
  claim_keys: string[];
}

export interface ImpactReport {
  severity: ImpactSeverity;
  changed_claims: ImpactChangedClaim[];
  risk_flags: ImpactRiskFlag[];
  readiness_delta: number;
  summary: {
    changed_claim_count: number;
    risk_count: number;
    new_conflicts: number;
  };
}

const SEVERITY_RANK: Record<ImpactSeverity, number> = {
  low: 1,
  medium: 2,
  high: 3,
};

function maxSeverity(values: ImpactSeverity[]): ImpactSeverity {
  return values.reduce<ImpactSeverity>(
    (highest, value) =>
      SEVERITY_RANK[value] > SEVERITY_RANK[highest] ? value : highest,
    "low",
  );
}

function changedClaimSeverity(item: DriftItem): ImpactSeverity {
  if (
    item.kind === "conflicted" ||
    (item.before?.status === "confirmed" &&
      item.after?.status !== "confirmed")
  ) {
    return "high";
  }
  if (
    item.kind === "removed" ||
    item.kind === "added" ||
    item.kind === "changed"
  ) {
    return "medium";
  }
  return "low";
}

function conflictSignature(
  conflict: AnalysisResult["conflicts"][number],
): string {
  const claims = conflict.sides
    .map((side) => side.claim_key)
    .sort((a, b) => a.localeCompare(b))
    .join("|");
  return `${conflict.family}:${claims}`;
}

function uniqueSorted(values: string[]): string[] {
  return [...new Set(values)].sort((a, b) => a.localeCompare(b));
}

/**
 * Build an impact report from two analyses and their drift report.
 * The drift argument is optional so callers cannot accidentally use stale drift.
 */
export function analyzeImpact(
  baseline: AnalysisResult,
  revised: AnalysisResult,
  drift: DriftReport = compareAnalyses(baseline, revised),
): ImpactReport {
  const changed_claims = drift.items
    .filter(
      (item): item is DriftItem & { kind: Exclude<DriftKind, "unchanged"> } =>
        item.kind !== "unchanged",
    )
    .map((item) => ({
      claim_key: item.claim_key,
      kind: item.kind,
      severity: changedClaimSeverity(item),
      before_status: item.before?.status ?? null,
      after_status: item.after?.status ?? null,
      note: item.note,
    }))
    .sort((a, b) => a.claim_key.localeCompare(b.claim_key));

  const risk_flags: ImpactRiskFlag[] = [];
  const baselineConflicts = new Set(
    baseline.conflicts
      .filter((conflict) => conflict.resolution === "open")
      .map(conflictSignature),
  );
  const newConflicts = revised.conflicts.filter(
    (conflict) =>
      conflict.resolution === "open" &&
      !baselineConflicts.has(conflictSignature(conflict)),
  );

  if (newConflicts.length > 0) {
    risk_flags.push({
      code: "new_conflict",
      severity: "high",
      message: `${newConflicts.length} new unresolved conflict${
        newConflicts.length === 1 ? "" : "s"
      } introduced.`,
      claim_keys: uniqueSorted(
        newConflicts.flatMap((conflict) =>
          conflict.sides.map((side) => side.claim_key),
        ),
      ),
    });
  }

  const readiness_delta =
    drift.readiness_after.score - drift.readiness_before.score;
  if (readiness_delta < 0) {
    risk_flags.push({
      code: "readiness_drop",
      severity: readiness_delta <= -15 ? "high" : "medium",
      message: `Readiness decreased by ${Math.abs(readiness_delta)} points.`,
      claim_keys: changed_claims.map((claim) => claim.claim_key),
    });
  }
  if (drift.readiness_before.band !== drift.readiness_after.band) {
    const bandRank = {
      not_ready: 0,
      needs_clarification: 1,
      ready_to_plan: 2,
    };
    if (
      bandRank[drift.readiness_after.band] <
      bandRank[drift.readiness_before.band]
    ) {
      risk_flags.push({
        code: "readiness_band_drop",
        severity: "high",
        message: `Readiness band dropped from ${drift.readiness_before.band} to ${drift.readiness_after.band}.`,
        claim_keys: changed_claims.map((claim) => claim.claim_key),
      });
    }
  }

  const removedConfirmed = drift.items.filter(
    (item) => item.kind === "removed" && item.before?.status === "confirmed",
  );
  if (removedConfirmed.length > 0) {
    risk_flags.push({
      code: "removed_confirmed_scope",
      severity: "high",
      message: "Previously confirmed scope was removed.",
      claim_keys: uniqueSorted(
        removedConfirmed.map((item) => item.claim_key),
      ),
    });
  }

  const becameUnresolved = drift.items.filter(
    (item) =>
      item.before?.status === "confirmed" &&
      item.after !== null &&
      item.after.status !== "confirmed" &&
      item.after.status !== "excluded",
  );
  if (becameUnresolved.length > 0) {
    risk_flags.push({
      code: "confirmed_became_unresolved",
      severity: "high",
      message: "Previously confirmed scope now requires clarification.",
      claim_keys: uniqueSorted(
        becameUnresolved.map((item) => item.claim_key),
      ),
    });
  }

  const addedConfirmed = drift.items.filter(
    (item) => item.kind === "added" && item.after?.status === "confirmed",
  );
  if (addedConfirmed.length > 0) {
    risk_flags.push({
      code: "scope_expansion",
      severity: "medium",
      message: "New confirmed scope was added.",
      claim_keys: uniqueSorted(addedConfirmed.map((item) => item.claim_key)),
    });
  }

  // When both analyses carry dependency graphs, surface transitive deliverable hits.
  if (
    (baseline.dependency_graph?.nodes.length ?? 0) > 0 &&
    (revised.dependency_graph?.nodes.length ?? 0) > 0
  ) {
    const deliverableNodeIds = (analysis: AnalysisResult): Set<string> =>
      new Set(
        analysis.requirements
          .filter(
            (requirement) =>
              requirement.category === "deliverable" ||
              requirement.category === "feature",
          )
          .map((requirement) => `requirement:${requirement.id}`),
      );

    const blockedDeliverables = (analysis: AnalysisResult): Set<string> => {
      const deliverables = deliverableNodeIds(analysis);
      const blocked = new Set<string>();
      for (const edge of analysis.dependency_graph.edges) {
        if (edge.kind === "blocks" && deliverables.has(edge.to)) {
          blocked.add(edge.to);
        }
      }
      return blocked;
    };

    const beforeBlocked = blockedDeliverables(baseline);
    const afterBlocked = blockedDeliverables(revised);
    const newlyBlocked = [...afterBlocked].filter(
      (id) => !beforeBlocked.has(id),
    );
    if (newlyBlocked.length > 0) {
      risk_flags.push({
        code: "transitive_deliverable_block",
        severity: "medium",
        message: `${newlyBlocked.length} deliverable/feature node${
          newlyBlocked.length === 1 ? "" : "s"
        } newly blocked by dependency changes.`,
        claim_keys: uniqueSorted(
          newlyBlocked.map((id) => id.replace(/^requirement:/, "")),
        ),
      });
    }
  }

  const severity = maxSeverity([
    ...changed_claims.map((claim) => claim.severity),
    ...risk_flags.map((flag) => flag.severity),
  ]);

  return {
    severity,
    changed_claims,
    risk_flags,
    readiness_delta,
    summary: {
      changed_claim_count: changed_claims.length,
      risk_count: risk_flags.length,
      new_conflicts: newConflicts.length,
    },
  };
}
