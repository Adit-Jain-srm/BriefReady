/**
 * Requirement intent ontology — separate deliverables from constraints,
 * exclusions, preferences, and current-state context.
 */

import type {
  CandidateRequirement,
  RequirementIntent,
  RequirementStatus,
} from "@/core/domain";
import { clauseAround } from "./clause";

const CURRENT_STATE =
  /\b(we already have|already (have|using|use)|currently (have|using)|existing)\b/i;

const PREFERENCE =
  /\b(prefer|preferably|ideally|would be nice|nice to have|optional)\b/i;

const CLIENT_SUPPLIES =
  /\b(we will (provide|supply)|client (will )?(provide|supply)|i(?:'| wi)?ll (send|provide)|we'll (provide|supply))\b/i;

export function inferIntent(
  source: string,
  candidate: CandidateRequirement,
  span: { start: number; end: number } | null,
): RequirementIntent {
  if (candidate.intent) return candidate.intent;
  if (candidate.proposed_status === "excluded" || candidate.polarity === "exclude") {
    return "exclusion";
  }

  const clause =
    span != null ? clauseAround(source, span.start, span.end) : source;

  if (CURRENT_STATE.test(clause)) return "current_state";
  if (CLIENT_SUPPLIES.test(clause) && /logo|copy|content|assets|brand/i.test(clause)) {
    return "constraint"; // ownership / supply constraint, not a deliverable to build
  }
  if (PREFERENCE.test(clause)) return "preference";

  switch (candidate.category) {
    case "deliverable":
    case "pages":
      return "deliverable";
    case "feature":
      return "feature";
    case "constraint":
    case "hosting":
      return "constraint";
    case "design":
    case "ambiguity":
      return "preference";
    default:
      return "other";
  }
}

/** Current-state and preferences must not become Confirmed deliverable scope. */
export function adjustStatusForIntent(
  status: RequirementStatus,
  intent: RequirementIntent,
): { status: RequirementStatus; note?: string } {
  if (intent === "current_state" && status === "confirmed") {
    return {
      status: "unclear",
      note: "Reads as current-state context, not a requested deliverable.",
    };
  }
  if (intent === "preference" && status === "confirmed") {
    return {
      status: "unclear",
      note: "Preference language is not established scope.",
    };
  }
  return { status };
}
