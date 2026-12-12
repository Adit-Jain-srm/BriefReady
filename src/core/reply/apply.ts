/**
 * Quote-verified reply reconciliation.
 * Answers bind to question ids; vague answers stay open; provenance client_reply.
 */

import type {
  AnalysisResult,
  ClarificationQuestion,
  Requirement,
} from "@/core/domain";
import {
  checkCommercialAnswer,
  withCommercial,
} from "@/core/commercial/evaluate";
import { reconcileEvidence } from "@/core/evidence/reconcile";
import { conflictFamily, hasHedge } from "@/core/semantic";
import { optimizeClarifications } from "@/core/clarification/optimize";
import { buildDependencyGraph } from "@/core/dependencies/graph";
import { analyzeRequest } from "@/core/pipeline/analyze";
import { scoreReadiness } from "@/core/readiness/score";
import { verifyExactQuote } from "@/core/evidence/verify-quote";
import { evidenceCorpus, REPLY_SEPARATOR } from "@/core/evidence/corpus";

const VAGUE_ANSWER =
  /\b(maybe|soon|asap|tbd|not sure|anything|whatever|modern|simple|later)\b/i;

export interface ReplyAnswer {
  question_id: string;
  answer_text: string;
}

export interface ApplyReplyInput {
  analysis: AnalysisResult;
  answers: ReplyAnswer[];
  /** Optional full reply paste used as evidence source. */
  reply_text?: string;
}

export interface ApplyReplyResult {
  analysis: AnalysisResult;
  applied: Array<{
    question_id: string;
    ok: boolean;
    reason: string;
  }>;
  readiness_before: ReturnType<typeof scoreReadiness>;
  readiness_after: ReturnType<typeof scoreReadiness>;
}

function findQuestion(
  analysis: AnalysisResult,
  id: string,
): ClarificationQuestion | undefined {
  return analysis.questions.find((q) => q.id === id);
}

function looksLikeBudgetOnly(answer: string): boolean {
  return (
    /\$|\b(usd|inr|eur|gbp|budget|dollar|rupee)\b/i.test(answer) &&
    !/\b(by|before|after|until|within|deadline|launch|deliver|january|february|march|april|may|june|july|august|september|october|november|december|week|day|month)\b/i.test(
      answer,
    )
  );
}

function isTypeCompatible(
  question: ClarificationQuestion,
  answer: string,
): boolean {
  const a = answer.toLowerCase();
  if (question.category === "timeline") {
    if (looksLikeBudgetOnly(answer)) return false;
    return /\b(january|february|march|april|may|june|july|august|september|october|november|december|\d{1,2}[\/\-]\d{1,2}|week|weeks|day|days|month|months|by\s+\d|within\s+\d|in\s+\d)\b/i.test(
      a,
    );
  }
  if (question.category === "budget") {
    return (
      /\$|\d/.test(a) || /\b(usd|inr|eur|gbp|dollar|rupee|budget)\b/i.test(a)
    );
  }
  if (question.category === "pages") {
    return /\d/.test(a);
  }
  return answer.trim().length >= 3;
}

/** A direct answer can settle one disputed value, never the whole reply page. */
function decisionOffset(text: string, family: string) {
  if (hasHedge(text) || /\?|\b(?:or|either|undecided|tbc)\b/i.test(text))
    return null;
  const { requirements } = reconcileEvidence(
    text,
    [
      {
        kind: "reply",
        name: "Client replies",
        source_id: "reply",
        page: 1,
        start: 0,
        end: text.length,
      },
    ],
    [],
  );
  const matches = requirements.filter(
    (row) => conflictFamily(row.claim_key) === family,
  );
  if (
    matches.length !== 1 ||
    !["confirmed", "excluded"].includes(matches[0].status)
  )
    return null;
  return matches[0].source_start;
}

/**
 * Apply client answers by appending them as evidence and re-analysing
 * the combined request+reply corpus for verified claims.
 */
export function applyReply(input: ApplyReplyInput): ApplyReplyResult {
  const readiness_before = scoreReadiness(input.analysis.gaps);
  const applied: ApplyReplyResult["applied"] = [];

  const acceptedLines: string[] = [];
  const bound: { start: number; family: string }[] = [];
  let position = 0;
  const commercialAnswers = { ...input.analysis.commercial_answers };
  let commercialChanged = false;

  for (const ans of input.answers) {
    const term = input.analysis.commercial.items.find(
      (item) => item.question && item.question_id === ans.question_id,
    );
    if (term) {
      const answer = ans.answer_text.trim();
      const ok = Boolean(checkCommercialAnswer(term.id, answer));
      if (ok) {
        commercialAnswers[term.id] = answer;
        commercialChanged = true;
      }
      applied.push({
        question_id: ans.question_id,
        ok,
        reason: ok
          ? "Commercial answer recorded"
          : term.title + " needs a specific decision.",
      });
      continue;
    }
    const q = findQuestion(input.analysis, ans.question_id);
    if (!q) {
      applied.push({
        question_id: ans.question_id,
        ok: false,
        reason: "Unknown question id",
      });
      continue;
    }
    const text = ans.answer_text.trim();
    if (!text) {
      applied.push({
        question_id: ans.question_id,
        ok: false,
        reason: "Empty answer",
      });
      continue;
    }
    if (VAGUE_ANSWER.test(text) && text.split(/\s+/).length < 6) {
      applied.push({
        question_id: ans.question_id,
        ok: false,
        reason: "Answer is too vague to settle this question",
      });
      continue;
    }
    if (!isTypeCompatible(q, text)) {
      applied.push({
        question_id: ans.question_id,
        ok: false,
        reason: `Answer type is incompatible with ${q.category}`,
      });
      continue;
    }

    const prefix = `Client clarification (${q.id}): `;
    const dispute =
      input.analysis.source_pages &&
      input.analysis.conflicts.find(
        (c) =>
          c.sides.length === q.related_requirement_ids.length &&
          c.sides.every((side) =>
            q.related_requirement_ids.includes(side.requirement_id),
          ),
      );
    if (dispute) {
      const start = decisionOffset(text, dispute.family);
      if (start == null) {
        applied.push({
          question_id: q.id,
          ok: false,
          reason:
            "State one clear decision, including the disputed item and its value.",
        });
        continue;
      }
      bound.push({
        start: position + prefix.length + start,
        family: dispute.family,
      });
    }
    acceptedLines.push(prefix + text);
    position += prefix.length + text.length + 1;
    applied.push({
      question_id: ans.question_id,
      ok: true,
      reason: "Accepted for re-analysis",
    });
  }

  const replyBlock =
    input.reply_text?.trim() ||
    (acceptedLines.length ? acceptedLines.join("\n") : "");

  const next = commercialChanged
    ? { ...input.analysis, commercial_answers: commercialAnswers }
    : input.analysis;
  if (!replyBlock) {
    return {
      analysis: commercialChanged ? withCommercial(next) : input.analysis,
      applied,
      readiness_before,
      readiness_after: readiness_before,
    };
  }

  const replyEvidence = [input.analysis.reply_evidence, replyBlock]
    .filter(Boolean)
    .join("\n");
  const combined = evidenceCorpus({
    ...input.analysis,
    reply_evidence: replyEvidence,
  });

  const replyStart =
    input.analysis.original_request.length + REPLY_SEPARATOR.length;
  const sourcePages = input.analysis.source_pages?.filter(
    (page) => page.kind !== "reply",
  );
  const previousDecisions =
    input.analysis.source_pages?.find((page) => page.kind === "reply")
      ?.decisions ?? [];
  const decisions = input.reply_text?.trim()
    ? previousDecisions
    : [
        ...previousDecisions,
        ...bound.map((d) => ({
          ...d,
          start: combined.length - replyBlock.length + d.start,
        })),
      ];
  sourcePages?.push({
    source_id: "reply",
    kind: "reply",
    name: "Client replies",
    ...(decisions.length ? { decisions } : {}),
    page: 1,
    start: replyStart,
    end: combined.length,
  });
  const reanalysed = analyzeRequest(combined, {
    sourcePages,
    mode: "rules-only",
    azureAttempted: false,
    azureOk: false,
    azureError: "Reply path uses rules-only re-analysis",
  });

  // Tag newly confirmed items whose quote lives in the reply section as client_reply
  for (const r of reanalysed.requirements) {
    if (
      r.source_start != null &&
      r.source_start >= replyStart &&
      r.status !== "missing"
    ) {
      r.provenance = "client_reply";
      // Ensure quote still verifies
      const v = verifyExactQuote(combined, r.source_quote, {
        preferNear: r.source_start,
      });
      if (!v.ok) {
        r.status = "unclear";
        r.explanation = `${r.explanation} Reply evidence could not be re-verified.`;
      }
    }
  }

  const readiness_after = scoreReadiness(reanalysed.gaps);

  // Keep the original request immutable — replies are evidence, not a rewrite.
  // Persist reply_evidence so Evidence pane offsets stay valid for client_reply.
  return {
    analysis: withCommercial({
      ...reanalysed,
      commercial_answers: next.commercial_answers,
      original_request: input.analysis.original_request,
      reply_evidence: replyEvidence,
    }),
    applied,
    readiness_before,
    readiness_after,
  };
}

export { evidenceCorpus } from "@/core/evidence/corpus";

/** Resolve an open conflict by user choice (not client evidence). */
export function chooseConflictSide(
  analysis: AnalysisResult,
  conflictId: string,
  sideIndex: number,
): AnalysisResult {
  const conflicts = analysis.conflicts.map((c) => {
    if (c.id !== conflictId) return c;
    if (sideIndex < 0 || sideIndex >= c.sides.length) return c;
    return {
      ...c,
      resolution: "chosen_by_user" as const,
      chosen_side_index: sideIndex,
      explanation: `${c.explanation} Chosen by user (not yet client-confirmed).`,
    };
  });

  const chosen = conflicts.find((c) => c.id === conflictId);
  let requirements: Requirement[] = analysis.requirements;
  if (chosen && chosen.chosen_side_index != null) {
    const side = chosen.sides[chosen.chosen_side_index]!;
    requirements = analysis.requirements.map((r) => {
      if (!chosen.sides.some((s) => s.requirement_id === r.id)) return r;
      if (r.id === side.requirement_id) {
        // User choice is provisional — must not seed Confirmed acceptance/export.
        return {
          ...r,
          status: "unclear" as const,
          explanation: `${r.explanation} Selected by user; confirm with client.`,
          provenance: "manual" as const,
        };
      }
      return {
        ...r,
        status: "unclear" as const,
        explanation: `${r.explanation} Not selected in conflict resolution.`,
      };
    });
  }

  const next: AnalysisResult = {
    ...analysis,
    requirements,
    conflicts,
    meta: {
      ...analysis.meta,
      open_conflicts: conflicts.filter((c) => c.resolution === "open").length,
    },
  };
  // Keep readiness in sync when only a conflict side is chosen (no re-analysis).
  next.readiness = scoreReadiness(next.gaps);
  next.dependency_graph = buildDependencyGraph(next);
  next.clarification_plan = optimizeClarifications(next);
  return next;
}
