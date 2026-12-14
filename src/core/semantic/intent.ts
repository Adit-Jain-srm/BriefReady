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
  if (
    candidate.proposed_status === "excluded" ||
    candidate.polarity === "exclude"
  ) {
    return "exclusion";
  }

  const clause =
    span != null ? clauseAround(source, span.start, span.end) : source;

  if (
    span &&
    ["feature", "deliverable", "pages"].includes(candidate.category)
  ) {
    // Tie timing to the item, so "contact form now and dashboard in
    // phase 2" keeps the form and defers only the dashboard.
    const prefix = source
      .slice(0, span.start)
      .split(/[.!?;\n]/)
      .at(-1)!;
    const quote = source.slice(span.start, span.end);
    const tail = source
      .slice(span.end)
      .split(/[.!?;\n,]|\b(?:but|while|then|with|including)\b/i)[0];
    // A shared qualifier applies to a list ("login and dashboard in phase 2").
    // An explicit timing or a new action starts a separate instruction.
    const first = tail.split(/\band\b/i)[0];
    const suffix = /\b(?:now|for launch|phase|later)\b/i.test(
      quote + " " + first,
    )
      ? first
      : tail.split(
          /\band\s+(?=(?:add|build|include|move|defer|implement|keep)\b)/i,
        )[0];
    const before = prefix
      .split(/\b(?:but|while|then)\b|,\s*(?=(?:for launch|now)\b)/i)
      .at(-1)!;
    // An open-vocabulary quote can itself include the timing words.
    const item = quote + " " + suffix;
    const local = before + " " + item;
    if (
      /\b(?:if (?:the )?(?:budget|time|funding) (?:allows?|permits?)|if (?:affordable|feasible|approved)|subject to (?:budget|approval))\b/i.test(
        local,
      )
    )
      return "preference";
    const launch =
      /\b(?:now|for launch|in phase (?:one|1))\b/i.test(item) &&
      !/\b(?:not now|later|phase (?:two|2))\b/i.test(item);
    const now =
      /\b(?:now required for launch|moved (?:up )?to launch|needed at launch|bring forward)\b/i;
    if (
      !launch &&
      !now.test(local) &&
      /\b(?:phase\s*(?:[2-9]|two|three)|later phase|after (?:the )?launch|post[- ]launch|future (?:release|version)|later on)\b/i.test(
        local,
      )
    )
      return "deferred";
    if (
      /\blater$/i.test(quote) ||
      /^\s*(?:is\s+)?(?:for\s+)?later\b/i.test(suffix)
    )
      return "deferred";
    if (/\b(?:have|has)\b/i.test(before) && /^\s+already\b/i.test(suffix))
      return "current_state";
  }

  if (candidate.intent) return candidate.intent;
  if (CURRENT_STATE.test(clause)) return "current_state";
  if (
    CLIENT_SUPPLIES.test(clause) &&
    /logo|copy|content|assets|brand/i.test(clause)
  ) {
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
  if (intent === "deferred" && status === "confirmed") {
    return {
      status: "unclear",
      note: "Requested for a later phase. Confirm timing before adding it to launch scope.",
    };
  }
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
