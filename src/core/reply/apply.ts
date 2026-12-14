/**
 * Quote-verified reply reconciliation.
 * Answers bind to question ids; vague answers stay open; provenance client_reply.
 */

import type { AnalysisResult, ClarificationQuestion } from "@/core/domain";
import {
  checkCommercialAnswer,
  withCommercial,
} from "@/core/commercial/evaluate";
import { hasMultiplePrices, pastePage } from "@/core/evidence/sources";
import { reconcileEvidence } from "@/core/evidence/reconcile";
import { conflictFamily, hasHedge } from "@/core/semantic";
import { analyzeRequest, type AnalyzeOptions } from "@/core/pipeline/analyze";
import { scoreReadiness } from "@/core/readiness/score";
import { verifyExactQuote } from "@/core/evidence/verify-quote";
import { evidenceCorpus, REPLY_SEPARATOR } from "@/core/evidence/corpus";
import { MAX_REQUEST_CHARS } from "@/core/domain/schemas";
import { MAX_EVIDENCE_CHARS } from "@/core/evidence/sources";
import { restoreSelections } from "./selection";

export class ReplyLimitError extends Error {}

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
  const end =
    next.original_request.length +
    REPLY_SEPARATOR.length +
    replyEvidence.length;
  const previousDecisions =
    input.analysis.source_pages?.find((page) => page.kind === "reply")
      ?.decisions ?? [];
  const decisions = input.reply_text?.trim()
    ? previousDecisions
    : [
        ...previousDecisions,
        ...bound.map((d) => ({
          ...d,
          start: end - replyBlock.length + d.start,
        })),
      ];
  const replayed = replayReplies(next, replyEvidence, decisions, {
    mode: "rules-only",
    azureError: "Reply path uses rules-only re-analysis",
  });
  const analysis = restoreSelections(next, replayed);
  return {
    analysis,
    applied,
    readiness_before,
    readiness_after: analysis.readiness,
  };
}

// Replay exactly once against the original sources. Offsets in the reply page
// are absolute, so the caller must only reuse them with unchanged evidence.
export function replayReplies(
  base: AnalysisResult,
  replyEvidence: string,
  decisions: { start: number; family: string }[] = [],
  options: AnalyzeOptions = {},
): AnalysisResult {
  const combined = evidenceCorpus({ ...base, reply_evidence: replyEvidence });
  if (
    replyEvidence.length > MAX_EVIDENCE_CHARS ||
    (!base.source_pages?.some((p) => p.kind !== "text" && p.kind !== "reply") &&
      combined.length > MAX_REQUEST_CHARS)
  )
    throw new ReplyLimitError(
      "Shorten the request or reply. Pasted text and replies share a 20,000 character limit. File-backed replies allow up to 60,000 characters.",
    );
  const replyStart = base.original_request.length + REPLY_SEPARATOR.length;
  // A first revision in a reply may introduce the second price. Its
  // coordinates must never be attributed to the original pasted request.
  const sourcePages = base.source_pages?.filter(
    (page) => page.kind !== "reply",
  ) ?? (hasMultiplePrices(combined) ? [pastePage(base.original_request)] : undefined);
  sourcePages?.push({
    source_id: "reply",
    kind: "reply",
    name: "Client replies",
    ...(decisions.length ? { decisions } : {}),
    page: 1,
    start: replyStart,
    end: combined.length,
  });
  const reanalysed = analyzeRequest(combined, { ...options, sourcePages });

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

  return withCommercial({
    ...reanalysed,
    commercial_answers: base.commercial_answers,
    original_request: base.original_request,
    reply_evidence: replyEvidence,
  });
}

export { evidenceCorpus } from "@/core/evidence/corpus";

export { chooseConflictSide } from "./selection";
