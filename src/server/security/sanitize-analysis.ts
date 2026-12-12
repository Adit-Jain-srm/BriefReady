/**
 * Re-verify client-supplied analysis before mutating / exporting.
 * Clients can forge Confirmed rows; only exact-quote evidence survives.
 */

import type { AnalysisResult, Requirement } from "@/core/domain";
import { buildBrief } from "@/core/artifacts/brief";
import { REPLY_SEPARATOR } from "@/core/evidence/corpus";
import { verifyExactQuote } from "@/core/evidence/verify-quote";

function demoteForged(requirement: Requirement, reason: string): Requirement {
  return {
    ...requirement,
    status: "unclear",
    explanation: `${requirement.explanation} (${reason})`.trim(),
  };
}

/**
 * Downgrade Confirmed requirements whose quotes are not exact substrings
 * of original_request (except client_reply provenance, which is reply-bound).
 */
export function sanitizeClientAnalysis(
  analysis: AnalysisResult,
): AnalysisResult {
  const source = analysis.original_request;
  const legacyBoundary = source.indexOf(REPLY_SEPARATOR);
  const reply =
    analysis.reply_evidence ??
    (legacyBoundary >= 0
      ? source.slice(legacyBoundary + REPLY_SEPARATOR.length)
      : "");
  const replyOffset =
    analysis.reply_evidence !== undefined
      ? source.length + REPLY_SEPARATOR.length
      : legacyBoundary + REPLY_SEPARATOR.length;
  const requirements = analysis.requirements.map((requirement) => {
    if (requirement.status !== "confirmed" && requirement.status !== "excluded")
      return requirement;
    const fromReply = requirement.provenance === "client_reply";
    const offset = fromReply ? replyOffset : 0;
    const near = requirement.source_start;
    const verified = verifyExactQuote(
      fromReply ? reply : source,
      requirement.source_quote,
      {
        preferNear: near == null ? undefined : near - offset,
      },
    );
    if (!verified.ok)
      return demoteForged(requirement, "quote failed re-verification");
    return {
      ...requirement,
      source_quote: verified.span.quote,
      source_start: offset + verified.span.start,
      source_end: offset + verified.span.end,
    };
  });

  const backedSections = new Map(
    buildBrief(requirements, analysis.conflicts).map((section) => [
      section.id,
      section,
    ]),
  );
  const brief = analysis.brief.map((section) => {
    if (section.status !== "confirmed") return section;
    const backed = backedSections.get(section.id);
    if (
      backed?.status === "confirmed" &&
      backed.body === section.body &&
      backed.heading === section.heading
    ) {
      return backed;
    }
    return { ...section, status: "to_be_confirmed" as const };
  });

  return {
    ...analysis,
    requirements,
    brief,
  };
}
