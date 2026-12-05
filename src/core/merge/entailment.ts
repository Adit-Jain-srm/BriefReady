/**
 * Claim-to-evidence entailment guard.
 * A matching quote is insufficient if the title invents unstated facts.
 */

import type { CandidateRequirement } from "@/core/domain";

const TECH_TOKENS =
  /\b(react|next\.?js|vue|angular|wordpress|shopify|webflow|node\.?js|typescript|python|django|laravel|aws|azure|gcp|mongodb|postgres|mysql|redis|kubernetes|docker|stripe|paypal|firebase|supabase)\b/gi;

const BUDGET_TOKENS =
  /\$\s?\d|\b(?:USD|INR|EUR|GBP)\s?\d|\b\d[\d,]*\s*(?:USD|INR|dollars|rupees|k)\b/gi;

const DATE_TOKENS =
  /\b(?:january|february|march|april|may|june|july|august|september|october|november|december)\b|\b\d{1,2}[\/\-]\d{1,2}(?:[\/\-]\d{2,4})?\b|\bwithin\s+\d+\s+(?:days?|weeks?|months?)\b/gi;

function collect(re: RegExp, text: string): Set<string> {
  const out = new Set<string>();
  const flags = re.flags.includes("g") ? re.flags : `${re.flags}g`;
  const r = new RegExp(re.source, flags);
  let m: RegExpExecArray | null;
  while ((m = r.exec(text)) !== null) {
    out.add(m[0].toLowerCase());
  }
  return out;
}

function inventsBeyond(
  claimText: string,
  evidence: string,
  pattern: RegExp,
): string[] {
  const claimHits = collect(pattern, claimText);
  const evidenceHits = collect(pattern, evidence);
  const invented: string[] = [];
  for (const hit of claimHits) {
    if (![...evidenceHits].some((e) => e.includes(hit) || hit.includes(e))) {
      invented.push(hit);
    }
  }
  return invented;
}

export interface EntailmentResult {
  ok: boolean;
  reason?: string;
}

/**
 * Returns ok:false when candidate title/explanation invents tech, budget, or dates
 * not present in the source quote (and ideally the surrounding evidence string).
 */
export function checkClaimEntailment(
  candidate: CandidateRequirement,
  evidenceText: string,
): EntailmentResult {
  if (candidate.proposed_status === "missing") {
    return { ok: true };
  }

  const claimBlob = `${candidate.title} ${candidate.explanation}`;
  const evidence = evidenceText || candidate.source_quote;

  const inventedTech = inventsBeyond(claimBlob, evidence, TECH_TOKENS);
  if (inventedTech.length) {
    return {
      ok: false,
      reason: `Title/explanation invents technology not in evidence: ${inventedTech.join(", ")}`,
    };
  }

  const inventedBudget = inventsBeyond(claimBlob, evidence, BUDGET_TOKENS);
  if (inventedBudget.length) {
    return {
      ok: false,
      reason: `Title/explanation invents budget not in evidence: ${inventedBudget.join(", ")}`,
    };
  }

  const inventedDates = inventsBeyond(claimBlob, evidence, DATE_TOKENS);
  if (inventedDates.length) {
    return {
      ok: false,
      reason: `Title/explanation invents date/timeline not in evidence: ${inventedDates.join(", ")}`,
    };
  }

  return { ok: true };
}
