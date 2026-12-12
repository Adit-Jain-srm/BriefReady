import type { AnalysisResult, RequirementCategory } from "@/core/domain";
import type { EvalCase, EvalFailure } from "./types";
import {
  analyzeRequest,
  applyReply,
  compareAnalyses,
  evidenceCorpus,
  type AzureProposal,
} from "@/core";

function quoteInvariantFailures(
  caseId: string,
  analysis: AnalysisResult,
): EvalFailure[] {
  const failures: EvalFailure[] = [];
  const source = evidenceCorpus(analysis);
  for (const r of analysis.requirements) {
    if (r.status === "missing") {
      if (r.source_quote) {
        failures.push({
          case_id: caseId,
          check: "missing_empty_quote",
          detail: `${r.id} (${r.claim_key}) Missing must have empty quote`,
        });
      }
      continue;
    }
    if (!r.source_quote) {
      failures.push({
        case_id: caseId,
        check: "quote_required",
        detail: `${r.id} (${r.claim_key}) status=${r.status} lacks source_quote`,
      });
      continue;
    }
    if (r.source_start == null || r.source_end == null ||
      source.slice(r.source_start, r.source_end) !== r.source_quote) {
      failures.push({
        case_id: caseId,
        check: "quote_subseteq",
        detail: `${r.id} quote not ⊆ source: ${JSON.stringify(r.source_quote)}`,
      });
    }
  }
  return failures;
}

function findClaim(
  analysis: AnalysisResult,
  claimKey: string,
): AnalysisResult["requirements"][number] | undefined {
  return analysis.requirements.find((r) => r.claim_key === claimKey);
}

export function runEvalCase(c: EvalCase): {
  id: string;
  title: string;
  ok: boolean;
  failures: EvalFailure[];
} {
  const failures: EvalFailure[] = [];

  const azureProposal: AzureProposal | null = c.azure_proposal
    ? {
        candidates: c.azure_proposal.candidates.map((cand) => ({
          title: cand.title,
          category: cand.category as RequirementCategory,
          proposed_status: cand.proposed_status,
          source_quote: cand.source_quote,
          explanation: cand.explanation ?? "",
          missing_details: cand.missing_details,
          polarity: cand.polarity,
          claim_key: cand.claim_key,
          provenance: "azure" as const,
        })),
        questions: c.azure_proposal.questions?.map((q) => ({
          question: q.question,
          priority: q.priority,
          addresses: q.addresses,
          category: q.category as RequirementCategory | undefined,
        })),
      }
    : null;

  let analysis = analyzeRequest(c.request, {
    azureProposal,
    azureAttempted: Boolean(azureProposal),
    azureOk: Boolean(azureProposal),
    mode: azureProposal ? "hybrid" : "rules-only",
  });

  if (c.expect.enforce_quote_invariant !== false) {
    failures.push(...quoteInvariantFailures(c.id, analysis));
  }

  for (const need of c.expect.must_have_claims || []) {
    const hit = findClaim(analysis, need.claim_key);
    if (!hit) {
      failures.push({
        case_id: c.id,
        check: "must_have_claims",
        detail: `Missing claim_key ${need.claim_key}`,
      });
      continue;
    }
    if (need.status && hit.status !== need.status) {
      failures.push({
        case_id: c.id,
        check: "must_have_claims.status",
        detail: `${need.claim_key} expected ${need.status}, got ${hit.status}`,
      });
    }
    if (need.polarity && hit.polarity !== need.polarity) {
      failures.push({
        case_id: c.id,
        check: "must_have_claims.polarity",
        detail: `${need.claim_key} expected polarity ${need.polarity}, got ${hit.polarity}`,
      });
    }
  }

  for (const key of c.expect.must_not_confirm || []) {
    const hit = findClaim(analysis, key);
    if (hit?.status === "confirmed") {
      failures.push({
        case_id: c.id,
        check: "must_not_confirm",
        detail: `${key} must not be confirmed`,
      });
    }
  }

  // Extra current-state guard: no Confirmed claim whose quote sits only in "already have" clause
  if (c.tags?.includes("current_state")) {
    for (const r of analysis.requirements) {
      if (r.status !== "confirmed" || r.source_start == null) continue;
      const window = analysis.original_request.slice(
        Math.max(0, r.source_start - 40),
        Math.min(analysis.original_request.length, (r.source_end ?? r.source_start) + 40),
      );
      if (
        /\balready have\b/i.test(window) &&
        /wordpress|blog/i.test(r.title + r.source_quote)
      ) {
        failures.push({
          case_id: c.id,
          check: "current_state_not_confirmed",
          detail: `Confirmed ${r.claim_key} appears tied to current-state wording`,
        });
      }
    }
    if (!analysis.readiness) {
      failures.push({
        case_id: c.id,
        check: "readiness_present",
        detail: "AnalysisResult must include readiness",
      });
    }
  }

  if (c.expect.min_open_conflicts != null) {
    const open = analysis.conflicts.filter((x) => x.resolution === "open")
      .length;
    if (open < c.expect.min_open_conflicts) {
      failures.push({
        case_id: c.id,
        check: "min_open_conflicts",
        detail: `expected >= ${c.expect.min_open_conflicts} open conflicts, got ${open}`,
      });
    }
  }

  if (c.expect.max_invented_brief_lines != null) {
    const invented = analysis.invention_audit.summary.invented;
    if (invented > c.expect.max_invented_brief_lines) {
      failures.push({
        case_id: c.id,
        check: "max_invented_brief_lines",
        detail: `expected <= ${c.expect.max_invented_brief_lines} invented lines, got ${invented}`,
      });
    }
  }

  if (c.reply) {
    const q = analysis.questions.find(
      (question) => question.category === c.reply!.question_category,
    );
    if (!q) {
      failures.push({
        case_id: c.id,
        check: "reply.question",
        detail: `No question for category ${c.reply.question_category}`,
      });
    } else {
      const result = applyReply({
        analysis,
        answers: [{ question_id: q.id, answer_text: c.reply.answer_text }],
      });
      analysis = result.analysis;
      const applied = result.applied[0];
      if (c.expect.reply_answer_ok === true && !applied?.ok) {
        failures.push({
          case_id: c.id,
          check: "reply_answer_ok",
          detail: applied?.reason ?? "answer rejected",
        });
      }
      if (c.expect.enforce_quote_invariant !== false) {
        failures.push(...quoteInvariantFailures(c.id, analysis));
      }
      // Reply must not invent blockchain-style confirmed claim keys
      const bad = analysis.requirements.find(
        (r) =>
          r.status === "confirmed" &&
          /blockchain|salesforce|teleport/i.test(r.title),
      );
      if (bad) {
        failures.push({
          case_id: c.id,
          check: "reply_no_invented_scope",
          detail: `Reply path confirmed invented scope: ${bad.title}`,
        });
      }
    }
  }

  if (c.revised_request) {
    const baseline = analyzeRequest(c.request, { mode: "rules-only" });
    const revised = analyzeRequest(c.revised_request, { mode: "rules-only" });
    const report = compareAnalyses(baseline, revised);
    if (
      c.expect.min_added != null &&
      report.summary.added < c.expect.min_added
    ) {
      failures.push({
        case_id: c.id,
        check: "min_added",
        detail: `expected >= ${c.expect.min_added} added, got ${report.summary.added}`,
      });
    }
    failures.push(...quoteInvariantFailures(c.id, baseline));
    failures.push(...quoteInvariantFailures(c.id, revised));
  }

  return {
    id: c.id,
    title: c.title,
    ok: failures.length === 0,
    failures,
  };
}
