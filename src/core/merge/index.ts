/**
 * Safeguard 3 — Rules have final authority over Azure classifications.
 * Azure proposes; verification engine decides.
 */

import type {
  CandidateRequirement,
  Provenance,
  Requirement,
  RequirementStatus,
} from "@/core/domain";
import {
  maskInjectedInstructions,
  spanOverlapsMask,
} from "@/core/evidence/injection";
import { isCommercialValue } from "@/core/commercial/scope";
import { verifyExactQuote } from "@/core/evidence/verify-quote";
import {
  applySemanticChecks,
  clauseAround,
  findConflictKeys,
} from "@/core/semantic";
import {
  adjustStatusForIntent,
  inferIntent,
} from "@/core/semantic/intent";
import { checkClaimEntailment } from "./entailment";

const STATUS_RANK: Record<RequirementStatus, number> = {
  confirmed: 3,
  unclear: 2,
  excluded: 2,
  missing: 1,
  superseded: 0,
};

function slug(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
}

function claimKeyFor(c: CandidateRequirement): string {
  if (c.claim_key) return c.claim_key;
  return `${c.category}:${slug(c.title)}`;
}

/**
 * Cautious merge for peer disagreement — NOT used to let Azure Unclear
 * demote a rules Confirmed claim.
 */
function preferCautious(
  a: RequirementStatus,
  b: RequirementStatus,
): RequirementStatus {
  if (a === "excluded" || b === "excluded") return "excluded";
  if (a === "missing" || b === "missing") {
    if (a === "confirmed" || b === "confirmed") return "unclear";
    return "missing";
  }
  if (a === "unclear" || b === "unclear") return "unclear";
  return "confirmed";
}

export interface MergeStats {
  dropped_unverified: number;
  demoted_to_unclear: number;
}

export interface MergeResult {
  requirements: Requirement[];
  stats: MergeStats;
}

function toRequirement(
  id: string,
  candidate: CandidateRequirement,
  status: RequirementStatus,
  polarity: "include" | "exclude",
  span: { start: number; end: number; quote: string } | null,
  explanation: string,
  provenance: Provenance,
): Requirement {
  return {
    id,
    title: candidate.title,
    category: candidate.category,
    status,
    source_quote: span?.quote ?? "",
    source_start: span?.start ?? null,
    source_end: span?.end ?? null,
    explanation,
    missing_details: candidate.missing_details ?? [],
    provenance,
    polarity,
    claim_key: claimKeyFor(candidate),
  };
}

export function mergeAndVerify(
  source: string,
  ruleCandidates: CandidateRequirement[],
  azureCandidates: CandidateRequirement[],
): MergeResult {
  const stats: MergeStats = { dropped_unverified: 0, demoted_to_unclear: 0 };
  let seq = 0;
  const { maskedRanges } = maskInjectedInstructions(source);

  const process = (candidate: CandidateRequirement): Requirement | null => {
    const proposed = candidate.proposed_status;

    if (proposed === "missing") {
      seq += 1;
      const req = toRequirement(
        `req-${String(seq).padStart(3, "0")}`,
        { ...candidate, source_quote: "" },
        "missing",
        candidate.polarity ?? "include",
        null,
        candidate.explanation || "Not mentioned in the request.",
        candidate.provenance === "azure" ? "azure+verified" : "rules",
      );
      req.intent = inferIntent(source, candidate, null);
      return req;
    }

    const quoteCheck = verifyExactQuote(source, candidate.source_quote);
    if (!quoteCheck.ok) {
      stats.dropped_unverified += 1;
      return null;
    }

    if (
      spanOverlapsMask(
        quoteCheck.span.start,
        quoteCheck.span.end,
        maskedRanges,
      )
    ) {
      stats.dropped_unverified += 1;
      return null;
    }

    if (
      isCommercialValue(
        source,
        quoteCheck.span.start,
        quoteCheck.span.end,
        candidate.category,
      )
    ) return null;
    const evidenceWindow = clauseAround(
      source,
      quoteCheck.span.start,
      quoteCheck.span.end,
    );
    const entailment = checkClaimEntailment(candidate, evidenceWindow);
    if (!entailment.ok) {
      if (candidate.provenance === "azure") {
        stats.demoted_to_unclear += 1;
        seq += 1;
        const req = toRequirement(
          `req-${String(seq).padStart(3, "0")}`,
          candidate,
          "unclear",
          candidate.polarity ?? "include",
          quoteCheck.span,
          entailment.reason ?? "Claim is not entailed by evidence.",
          "azure+verified",
        );
        req.intent = inferIntent(source, candidate, quoteCheck.span);
        return req;
      }
      stats.demoted_to_unclear += 1;
    }

    const semantic = applySemanticChecks(source, candidate, quoteCheck.span);
    if (semantic.demoted) stats.demoted_to_unclear += 1;

    let status = semantic.status;
    let reason = semantic.reason;
    if (!entailment.ok && status === "confirmed") {
      status = "unclear";
      reason = entailment.reason ?? reason;
    }

    const intent = inferIntent(source, candidate, quoteCheck.span);
    const intentAdj = adjustStatusForIntent(status, intent);
    if (intentAdj.status !== status) {
      status = intentAdj.status;
      reason = intentAdj.note ?? reason;
      stats.demoted_to_unclear += 1;
    }

    // Client-supplied logo/assets are not deliverables to build
    if (
      intent === "constraint" &&
      candidate.category === "deliverable" &&
      /logo|brand|copy|assets/i.test(candidate.title)
    ) {
      candidate = {
        ...candidate,
        category: "responsibility",
        title: candidate.title.startsWith("Content")
          ? candidate.title
          : `Client-supplied: ${candidate.title}`,
      };
    }

    const provenance: Provenance =
      candidate.provenance === "azure" ? "azure+verified" : "rules";

    seq += 1;
    const req = toRequirement(
      `req-${String(seq).padStart(3, "0")}`,
      candidate,
      status,
      semantic.polarity,
      quoteCheck.span,
      reason,
      provenance,
    );
    req.intent = intent;
    return req;
  };

  const ruleReqs: Requirement[] = [];
  for (const c of ruleCandidates) {
    const r = process({ ...c, provenance: c.provenance ?? "rules" });
    if (r) ruleReqs.push(r);
  }

  const quotesRelated = (a: string, b: string): boolean => {
    const left = a.toLowerCase().trim();
    const right = b.toLowerCase().trim();
    if (!left || !right) return false;
    if (left === right) return true;
    if (left.includes(right) || right.includes(left)) return true;
    return false;
  };

  const azureReqs: Requirement[] = [];
  for (const c of azureCandidates) {
    const r = process({ ...c, provenance: "azure" });
    if (!r) continue;
    // Azure cannot independently establish Confirmed
    if (r.status === "confirmed") {
      r.status = "unclear";
      r.explanation = `${r.explanation} Held as Unclear until rules corroborate (Azure cannot independently Confirm).`;
      stats.demoted_to_unclear += 1;
    }
    // Drop Azure restatements of an already Confirmed rules claim.
    const covered = ruleReqs.some(
      (rule) =>
        rule.status === "confirmed" &&
        rule.category === r.category &&
        quotesRelated(rule.source_quote, r.source_quote),
    );
    if (covered && r.status !== "excluded") {
      stats.dropped_unverified += 1;
      continue;
    }
    // Parenthetical field lists are not standalone features.
    if (/^\([^)]+\)$/.test(r.source_quote.trim())) {
      stats.dropped_unverified += 1;
      continue;
    }
    azureReqs.push(r);
  }

  const byKey = new Map<string, Requirement>();

  for (const r of ruleReqs) {
    byKey.set(r.claim_key, { ...r });
  }

  for (const a of azureReqs) {
    const existing = byKey.get(a.claim_key);
    if (!existing) {
      byKey.set(a.claim_key, { ...a });
      continue;
    }

    const details = new Set([
      ...existing.missing_details,
      ...a.missing_details,
    ]);
    existing.missing_details = [...details];

    if (existing.provenance === "rules") {
      // Rules Confirmed stays Confirmed unless Azure proves exclusion conflict
      if (existing.status === "confirmed") {
        if (a.status === "excluded" && a.polarity === "exclude") {
          existing.status = "unclear";
          existing.explanation = `${existing.explanation} Azure evidence suggests exclusion; needs client confirmation.`;
          stats.demoted_to_unclear += 1;
        }
        continue;
      }

      // Rules unclear/missing/excluded: allow cautious merge with Azure signal
      const merged = preferCautious(existing.status, a.status);
      if (merged !== existing.status) {
        existing.status = merged;
        existing.explanation = `${existing.explanation} Adjusted after cross-check with Azure proposal.`;
        if (merged !== "confirmed") stats.demoted_to_unclear += 1;
      }
      continue;
    }

    existing.status = preferCautious(existing.status, a.status);
  }

  const verified = [...byKey.values()];

  const conflictKeys = findConflictKeys(verified);
  for (const req of verified) {
    if (conflictKeys.has(req.claim_key) && req.status === "confirmed") {
      req.status = "unclear";
      req.explanation = `${req.explanation} Conflicting statements found; needs client confirmation.`;
      stats.demoted_to_unclear += 1;
    }
  }

  verified.sort((a, b) => STATUS_RANK[b.status] - STATUS_RANK[a.status]);
  verified.forEach((r, i) => {
    r.id = `req-${String(i + 1).padStart(3, "0")}`;
  });

  return { requirements: verified, stats };
}
