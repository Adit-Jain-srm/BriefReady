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

export function normalizeBudgetAmount(text: string): string | null {
  const match =
    /\$?\s*([\d,]+(?:\.\d+)?)\s*(k\b)?/i.exec(text) ??
    /\b([\d,]+(?:\.\d+)?)\s*(?:usd|dollars|inr|rupees)\b/i.exec(text);
  if (!match) return null;
  let value = Number.parseFloat(match[1]!.replace(/,/g, ""));
  if (!Number.isFinite(value)) return null;
  if (match[2]) value *= 1000;
  const currency = /\bINR|rupees|₹/i.test(text)
    ? "INR"
    : /\bEUR|€/i.test(text)
      ? "EUR"
      : /\bGBP|£/i.test(text)
        ? "GBP"
        : "USD";
  return currency + value;
}

function singleValuedConflict(
  family: string,
  includes: Requirement[],
): boolean {
  if (family === "budget") {
    const amounts = new Set(
      includes
        .map((item) =>
          normalizeBudgetAmount(`${item.source_quote} ${item.title}`),
        )
        .filter((value): value is string => value != null),
    );
    // Same dollar figure restated with different titles is not a conflict.
    if (amounts.size <= 1) return false;
    return true;
  }

  if (family === "pages") {
    const counts = new Set(
      includes
        .map((item) => {
          const match = /\b(\d+)\s*(?:pages?|screens?)\b/i.exec(
            `${item.source_quote} ${item.title}`,
          );
          return match?.[1] ?? null;
        })
        .filter((value): value is string => value != null),
    );
    if (counts.size <= 1) return false;
    return true;
  }

  const titles = new Set(includes.map((i) => i.title.toLowerCase().trim()));
  return titles.size > 1;
}

/**
 * Build conflict records from requirements that collide on a family.
 * Call after merge demotion so sides reflect Unclear/Excluded statuses.
 */
export function buildConflictLedger(requirements: Requirement[]): Conflict[] {
  const byFamily = new Map<string, Requirement[]>();

  for (const r of requirements) {
    if (r.status === "missing" || r.status === "superseded") continue;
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
    let sides = list;

    if (includes.length && excludes.length) {
      conflicted = true;
      explanation =
        "Include and exclude statements conflict; client confirmation required.";
      // Only the colliding polarities — drop unrelated same-family noise.
      sides = [...includes, ...excludes];
    } else if (
      isSingleValuedFamily(family) &&
      singleValuedConflict(family, includes)
    ) {
      conflicted = true;
      explanation = `Multiple conflicting ${family} values were stated.`;
      sides = includes;
    }

    if (!conflicted) continue;

    n += 1;
    const category = (list[0]?.category ?? "other") as RequirementCategory;
    conflicts.push({
      id: `conflict-${String(n).padStart(3, "0")}`,
      family,
      category,
      resolution: "open",
      sides: sides.map(toSide),
      explanation,
      chosen_side_index: null,
    });
  }

  return conflicts;
}

/** Categories blocked from confirmed brief bodies while a conflict is open. */
export function openConflictCategories(
  conflicts: Conflict[],
): Set<RequirementCategory> {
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
