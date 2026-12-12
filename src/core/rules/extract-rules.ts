/**
 * Deterministic candidate extraction (path B).
 * Produces candidates; verification engine still decides final status.
 */

import { DELIVERABLE_PATTERNS, FEATURE_PATTERNS } from "./lexicon";
import type { CandidateRequirement } from "@/core/domain";
import { isCommercialValue } from "@/core/commercial/scope";
import { verifyExactQuote } from "@/core/evidence/verify-quote";
import { extractOpenVocabCandidates } from "./open-vocab";

function pushUnique(
  list: CandidateRequirement[],
  candidate: CandidateRequirement,
): void {
  const key = `${candidate.claim_key}|${candidate.source_quote.toLowerCase()}|${candidate.proposed_status}`;
  if (
    list.some(
      (c) =>
        `${c.claim_key}|${c.source_quote.toLowerCase()}|${c.proposed_status}` ===
        key,
    )
  ) {
    return;
  }
  list.push(candidate);
}

export function extractRuleCandidates(source: string): CandidateRequirement[] {
  const out: CandidateRequirement[] = [];

  for (const d of DELIVERABLE_PATTERNS) {
    const m = d.pattern.exec(source);
    if (!m) continue;
    const verified = verifyExactQuote(source, m[0]);
    if (!verified.ok) continue;
    // Role-aware noun suppression: "we will provide the logo" is not a logo deliverable
    const around = source.slice(
      Math.max(0, verified.span.start - 40),
      Math.min(source.length, verified.span.end + 40),
    );
    if (
      /logo|branding/i.test(d.title) &&
      /\b(provide|supply|send)\b/i.test(around)
    ) {
      continue;
    }
    pushUnique(out, {
      title: d.title,
      category: "deliverable",
      proposed_status: "confirmed",
      source_quote: verified.span.quote,
      explanation: "Explicit deliverable mentioned in the request.",
      missing_details: [],
      provenance: "rules",
      polarity: "include",
      claim_key: d.key,
      intent: "deliverable",
    });
  }

  for (const f of FEATURE_PATTERNS) {
    const m =
      f.key === "feature:payment"
        ? [...source.matchAll(new RegExp(f.pattern.source, "gi"))].find(
            (hit) =>
              !isCommercialValue(
                source,
                hit.index,
                hit.index + hit[0].length,
                "feature",
              ),
          )
        : f.pattern.exec(source);
    if (!m) continue;
    const phrase =
      f.key === "feature:payment" && source.indexOf(m[0]) !== m.index
        ? (/^payment (?:gateway|integration|processing|processor|form|page|button|api|system|module|feature|flow)\b/i.exec(
            source.slice(m.index),
          )?.[0] ?? m[0])
        : m[0];
    const verified = verifyExactQuote(source, phrase, { preferNear: m.index });
    if (!verified.ok) continue;
    pushUnique(out, {
      title: f.title,
      category: "feature",
      proposed_status: "confirmed",
      source_quote: verified.span.quote,
      explanation: "Explicit feature mentioned in the request.",
      missing_details: f.missing,
      provenance: "rules",
      polarity: "include",
      claim_key: f.key,
    });
  }

  // Timeline: concrete dates / relative windows
  const datePatterns: Array<{
    re: RegExp;
    title: (m: RegExpExecArray) => string;
  }> = [
    {
      re: /\bby\s+((?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2}(?:,?\s*\d{4})?|\d{1,2}[\/\-]\d{1,2}(?:[\/\-]\d{2,4})?)\b/i,
      title: (m) => `Deadline: ${m[1]}`,
    },
    {
      re: /\bwithin\s+(\d+)\s+(days?|weeks?|months?)\b/i,
      title: (m) => `Timeline: within ${m[1]} ${m[2]}`,
    },
    {
      re: /\bin\s+(\d+)\s+(days?|weeks?|months?)\b/i,
      title: (m) => `Timeline: in ${m[1]} ${m[2]}`,
    },
  ];

  for (const { re, title } of datePatterns) {
    const flags = re.flags.includes("g") ? re.flags : `${re.flags}g`;
    const global = new RegExp(re.source, flags);
    let m: RegExpExecArray | null;
    while ((m = global.exec(source)) !== null) {
      const verified = verifyExactQuote(source, m[0], {
        preferNear: m.index,
      });
      if (!verified.ok) continue;
      pushUnique(out, {
        title: title(m),
        category: "timeline",
        proposed_status: "confirmed",
        source_quote: verified.span.quote,
        explanation: "Concrete timeline language found.",
        missing_details: [],
        provenance: "rules",
        polarity: "include",
        claim_key: `timeline:${verified.span.quote.toLowerCase()}`,
      });
    }
  }

  // Urgency without date → unclear (rules authority)
  if (
    /\b(asap|urgently|as soon as possible)\b/i.test(source) &&
    !out.some(
      (c) => c.category === "timeline" && c.proposed_status === "confirmed",
    )
  ) {
    const m = /\b(asap|urgently|as soon as possible)\b/i.exec(source);
    if (m) {
      const verified = verifyExactQuote(source, m[0]);
      if (verified.ok) {
        pushUnique(out, {
          title: "Delivery urgency",
          category: "timeline",
          proposed_status: "unclear",
          source_quote: verified.span.quote,
          explanation: "Urgency is stated without a concrete date.",
          missing_details: ["Hard deadline or milestone dates"],
          provenance: "rules",
          polarity: "include",
          claim_key: "timeline:urgency",
        });
      }
    }
  }

  // Budget
  const budgetRe =
    /(?:[$₹€£]|\b(?:USD|INR|EUR|GBP))\s?\d(?:[\d,]*\d)?(?:\.\d+)?(?:\s*k\b)?|\b\d[\d,]*\s*(?:USD|INR|EUR|GBP|dollars|rupees)\b/i;
  const budgetMatch = [
    ...source.matchAll(new RegExp(budgetRe.source, "gi")),
  ].find(
    (hit) =>
      !isCommercialValue(
        source,
        hit.index,
        hit.index + hit[0].length,
        "budget",
      ),
  );
  if (budgetMatch) {
    const verified = verifyExactQuote(source, budgetMatch[0]);
    if (verified.ok) {
      pushUnique(out, {
        title: `Budget: ${verified.span.quote}`,
        category: "budget",
        proposed_status: "confirmed",
        source_quote: verified.span.quote,
        explanation: "Budget figure stated in the request.",
        missing_details: [],
        provenance: "rules",
        polarity: "include",
        claim_key: `budget:${verified.span.quote}`,
      });
    }
  }

  // Pages count
  const pagesRe = /\b(\d+)\s*(?:pages?|screens?)\b/i;
  const pagesMatch = pagesRe.exec(source);
  if (pagesMatch) {
    const verified = verifyExactQuote(source, pagesMatch[0]);
    if (verified.ok) {
      pushUnique(out, {
        title: pagesMatch[0],
        category: "pages",
        proposed_status: "confirmed",
        source_quote: verified.span.quote,
        explanation: "Page or screen count stated.",
        missing_details: [],
        provenance: "rules",
        polarity: "include",
        claim_key: `pages:${pagesMatch[1]}`,
      });
    }
  }

  // Content ownership hints
  if (
    /\b(we will (provide|supply)|client (will )?(provide|supply)|i(?:'| wi)?ll (send|provide))\b/i.test(
      source,
    )
  ) {
    const m =
      /\b(we will (provide|supply)|client (will )?(provide|supply)|i(?:'| wi)?ll (send|provide))[^.!?\n]{0,80}/i.exec(
        source,
      );
    if (m) {
      const snippet = m[0].trim();
      const verified = verifyExactQuote(source, snippet);
      if (verified.ok) {
        pushUnique(out, {
          title: "Content / asset ownership",
          category: "responsibility",
          proposed_status: "confirmed",
          source_quote: verified.span.quote,
          explanation: "Ownership language found for content or assets.",
          missing_details: [],
          provenance: "rules",
          polarity: "include",
          claim_key: "responsibility:content-owner",
        });
      }
    }
  } else if (/\b(content|copy|assets|images|logo)\b/i.test(source)) {
    const m = /\b(content|copy|assets|images|logo)\b/i.exec(source);
    if (m) {
      const verified = verifyExactQuote(source, m[0]);
      if (verified.ok) {
        pushUnique(out, {
          title: "Content and assets",
          category: "content",
          proposed_status: "unclear",
          source_quote: verified.span.quote,
          explanation: "Content is mentioned but ownership is unresolved.",
          missing_details: ["Who supplies final copy and assets"],
          provenance: "rules",
          polarity: "include",
          claim_key: "content:mentioned",
        });
      }
    }
  }

  // Tech constraints
  const techRe =
    /\b(react|next\.?js|vue|angular|wordpress|shopify|webflow|node\.?js|typescript|python|django|laravel)\b/i;
  const techMatch = techRe.exec(source);
  if (techMatch) {
    const verified = verifyExactQuote(source, techMatch[0]);
    if (verified.ok) {
      pushUnique(out, {
        title: `Stack: ${verified.span.quote}`,
        category: "constraint",
        proposed_status: "confirmed",
        source_quote: verified.span.quote,
        explanation: "Technical constraint named in the request.",
        missing_details: [],
        provenance: "rules",
        polarity: "include",
        claim_key: `constraint:${verified.span.quote.toLowerCase()}`,
      });
    }
  }

  // Acceptance / DoD hints
  if (
    /\b(acceptance criteria|definition of done|sign[\s-]?off|approved by)\b/i.test(
      source,
    )
  ) {
    const m =
      /\b(acceptance criteria|definition of done|sign[\s-]?off|approved by)[^.!?\n]{0,60}/i.exec(
        source,
      );
    if (m) {
      const verified = verifyExactQuote(source, m[0].trim());
      if (verified.ok) {
        pushUnique(out, {
          title: "Acceptance / sign-off",
          category: "acceptance",
          proposed_status: "confirmed",
          source_quote: verified.span.quote,
          explanation: "Acceptance language found.",
          missing_details: [],
          provenance: "rules",
          polarity: "include",
          claim_key: "acceptance:mentioned",
        });
      }
    }
  }

  for (const c of extractOpenVocabCandidates(source)) {
    pushUnique(out, c);
  }

  return out;
}
