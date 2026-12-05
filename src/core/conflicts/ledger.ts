/**
 * First-class dual-evidence conflict ledger.
 * Open conflicts block confirmed brief promotion for their categories.
 */

import type {
  Conflict,
  ConflictSide,
  Requirement,
  RequirementCategory,
} from "@/core/domain";
import { conflictFamily } from "@/core/semantic";

function toSide(r: Requirement): ConflictSide {
  return {
    requirement_id: r.id,
    title: r.title,
    claim_key: r.claim_key,
    source_quote: r.source_quote,
    source_start: r.source_start,
    source_end: r.source_end,
    polarity: r.polarity,
    status: r.status,
  };
}

function isSingleValuedFamily(family: string): boolean {
  return family === "timeline" || family === "budget" || family === "pages";
}

/**
 * Build conflict records from requirements that collide on a family.
 * Call after merge demotion so sides reflect Unclear/Excluded statuses.
 */
export function buildConflictLedger(requirements: Requirement[]): Conflict[] {
  const byFamily = new Map<string, Requirement[]>();

  for (const r of requirements) {
    if (r.status === "missing") continue;
    if (!r.source_quote && r.status !== "excluded") continue;
    const family = conflictFamily(r.claim_key);
    const list = byFamily.get(family) ?? [];
    list.push(r);
    byFamily.set(family, list);
  }

  const conflicts: Conflict[] = [];
  let n = 0;

  for (const [family, list] of byFamily) {
    if (list.length < 2) continue;

    const includes = list.filter((i) => i.polarity === "include");
    const excludes = list.filter(
      (i) => i.polarity === "exclude" || i.status === "excluded",
    );

    let conflicted = false;
    let explanation = "";

    if (includes.length && excludes.length) {
      conflicted = true;
      explanation =
        "Include and exclude statements conflict; client confirmation required.";
    } else if (isSingleValuedFamily(family)) {
      const titles = new Set(
        includes.map((i) => i.title.toLowerCase().trim()),
      );
      if (titles.size > 1) {
        conflicted = true;
        explanation = `Multiple conflicting ${family} values were stated.`;
      }
    }

    if (!conflicted) continue;

    n += 1;
    const category = (list[0]?.category ?? "other") as RequirementCategory;
    conflicts.push({
      id: `conflict-${String(n).padStart(3, "0")}`,
      family,
      category,
      resolution: "open",
      sides: list.map(toSide),
      explanation,
      chosen_side_index: null,
    });
  }

  return conflicts;
}

/** Categories blocked from confirmed brief bodies while a conflict is open. */
export function openConflictCategories(conflicts: Conflict[]): Set<RequirementCategory> {
  const set = new Set<RequirementCategory>();
  for (const c of conflicts) {
    if (c.resolution === "open") set.add(c.category);
  }
  return set;
}

export function openConflictRequirementIds(conflicts: Conflict[]): Set<string> {
  const ids = new Set<string>();
  for (const c of conflicts) {
    if (c.resolution !== "open") continue;
    for (const s of c.sides) ids.add(s.requirement_id);
  }
  return ids;
}
