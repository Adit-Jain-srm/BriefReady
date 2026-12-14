import type {
  CandidateRequirement,
  Requirement,
  SourceSpan,
} from "@/core/domain";
import { mergeAndVerify } from "@/core/merge";
import { extractRuleCandidates } from "@/core/rules/extract-rules";
import { conflictFamily, featureRemoval, hasHedge } from "@/core/semantic";
import {
  buildConflictLedger,
  normalizeBudgetAmount,
} from "@/core/conflicts/ledger";
import { evidenceRegions, hasMultiplePrices, joinWrappedLines, type SourcePage } from "./sources";

function identity(r: Requirement) {
  const family = conflictFamily(r.claim_key);
  let value = r.claim_key.toLowerCase();
  if (family === "budget")
    value = normalizeBudgetAmount(r.source_quote) ?? value;
  if (family === "pages") value = r.source_quote.match(/\d+/)?.[0] ?? value;
  if (family === "timeline") value = r.title.toLowerCase().replaceAll(",", "");
  return [family, r.polarity, value].join("|");
}

function isReplacement(clause: string, r: Requirement) {
  if (hasHedge(clause) || clause.includes("?")) return false;
  const prefix = clause.slice(0, r.source_start!);
  if (r.category === "feature" && featureRemoval(prefix) === "remove")
    return true;
  // A comma in "from May 12, 2027 to ..." is part of the date.
  if (
    r.category === "timeline" &&
    /\b(?:moved|shifted|changed|updated|extended|pushed back)(?:\s+from\s+[^;.!?\n]{1,30})?\s+to\s*$/i.test(
      prefix,
    )
  )
    return true;
  // An updated budget must not retire unrelated features alongside it.
  const cue =
    /\b(?:updated?|revised|correction|changed?|moved|now|instead|supersedes?|replaces?|final|increased|decreased|raised|lowered|reduced|extended|pushed back|no longer|removed?|dropped)\b/i;
  if (
    r.category === "budget" &&
    !/\b(?:budget|price|cost|quote|fee|total|amount|spend)\b/i.test(prefix)
  ) {
    // "Update the website for $X" requests work, not a price revision.
    return (
      /\b(?:update|revision|correction|revised|now|instead)\s*:?\s*$/i.test(
        prefix,
      ) || /\bfrom\s+\S+\s+to\s*$/i.test(prefix)
    );
  }
  const local = prefix.split(/[,;]|\band\b/i).at(-1) ?? "";
  return (
    cue.test(local) ||
    /\bfrom\s+[^ ]+(?:\s+\d[\d,]*)?\s+to\s*$/i.test(prefix) ||
    /^\s+(?:is\s+)?no longer\b/i.test(clause.slice(r.source_end!)) ||
    /\b(?:replaces|supersedes) (?:the )?(?:old|prior|previous|original)\b/i.test(
      clause.slice(r.source_end!),
    )
  );
}

function candidatesFor(clause: string) {
  const candidates = extractRuleCandidates(clause);
  // A change "from $X to $Y" asserts the destination only. The older value
  // still has its own history when it was asserted in an earlier source.
  const budget = candidates.find((c) => c.category === "budget");
  const revised =
    /\bfrom\s+(?:[$€£₹]|USD|EUR|INR|GBP)\s*[\d,.]+k?\s+to\s+((?:[$€£₹]|USD|EUR|INR|GBP)\s*\d[\d,]*(?:\.\d+)?k?)\b/i.exec(
      clause,
    );
  if (budget && revised) {
    budget.title = "Budget: " + revised[1];
    budget.source_quote = revised[1];
    budget.claim_key = "budget:" + revised[1];
  }
  for (const c of candidates) {
    if (
      c.category === "acceptance" &&
      /^(?:acceptance criteria|definition of done|sign[\s-]?off|approved by)(?:\s+(?:notes?|summary|history|log)\b.*|:)?$/i.test(
        c.source_quote,
      )
    ) {
      c.proposed_status = "unclear";
      c.explanation =
        "The document mentions approval without specifying a decision or criteria.";
    }
    if (c.category !== "feature") continue;
    const point = clause.indexOf(c.source_quote);
    const before = clause.slice(0, point);
    const after = clause.slice(point + c.source_quote.length);
    const removal = featureRemoval(before);
    if (removal === "keep") continue;
    if (
      removal === "remove" ||
      removal === "exclude" ||
      /^\s+(?:is\s+)?(?:no longer (?:needed|required)|out of scope|excluded)\b/i.test(
        after,
      )
    ) {
      c.polarity = "exclude";
      c.proposed_status = "excluded";
    }
  }
  const deadline =
    /\b(?:deadline|launch(?: date)?|due(?: date)?|delivery(?: date)?)\s*(?:(?:is|:|to|now|on|(?:has (?:been )?|was )?(?:moved|changed|updated|shifted|pushed back|extended)|from [^;.!?\n]{1,30} to)\s*){0,3}((?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2}(?:,?\s+\d{4})?|\d{4}-\d{2}-\d{2})\b/i.exec(
      clause,
    );
  if (deadline && !candidates.some((c) => c.category === "timeline")) {
    const alternatives = /^\s*(?:or\b|\/)/i.test(
      clause.slice(deadline.index + deadline[0].length),
    );
    candidates.push({
      category: "timeline",
      proposed_status: alternatives ? "unclear" : "confirmed",
      title: "Deadline: " + deadline[1],
      claim_key: "timeline:" + deadline[1].toLowerCase(),
      source_quote: deadline[1],
      explanation: alternatives
        ? "Confirm one delivery date."
        : "Explicit delivery date.",
    });
  }
  return candidates;
}

interface Entry {
  row: Requirement;
  latest: string;
  replacedBy?: Entry;
}

// Verify within a sentence so a repeated quote can have a different polarity
// on a different page. Reconcile values only after local verification.
export function reconcileEvidence(
  text: string,
  pages: SourcePage[],
  proposals: CandidateRequirement[],
) {
  const entries: Entry[] = [];
  const active = new Map<string, Entry>();
  const stats = { demoted_to_unclear: 0, dropped_unverified: 0 };
  const pending = new Set(proposals);
  for (const page of evidenceRegions(pages)) {
    const original = joinWrappedLines(text.slice(page.start, page.end));
    // Split price revisions on punctuation without moving any source offsets.
    // Thousands separators and unrelated lists must survive untouched.
    const body = hasMultiplePrices(original)
      ? original
          .replace(/,(?=\s+(?:(?:but\s+)?(?:now|revised|updated|instead|budget|new price)\b|[$€£₹]))/gi, ";")
          .replace(/\s(?=(?:and|or|but)\s+(?:(?:now|revised|updated|instead|budget|new price)\b|[$€£₹]|(?:USD|INR|GBP|EUR)\s*\d))/gi, ";")
      : original;
    for (const part of body.matchAll(/(?:[^\n;.!?]|\.(?=\S))+[.!?;]?/g)) {
      const clause = part[0];
      const offset = page.start + part.index;
      const local = [...pending].filter(
        (c) =>
          c.source_quote && clause.includes(joinWrappedLines(c.source_quote)),
      );
      for (const c of local) pending.delete(c);
      const verified = mergeAndVerify(
        clause,
        candidatesFor(clause),
        local.map((c) => ({
          ...c,
          source_quote: joinWrappedLines(c.source_quote),
        })),
      );
      stats.dropped_unverified += verified.stats.dropped_unverified;
      stats.demoted_to_unclear += verified.stats.demoted_to_unclear;
      for (const r of verified.requirements) {
        if (r.source_start == null || r.source_end == null) continue;
        // A model can restate an exclusion with a different key. It must
        // follow the same decision as the locally verified claim.
        if (
          r.provenance === "azure+verified" &&
          verified.requirements.some(
            (rule) =>
              rule.provenance === "rules" &&
              (rule.category === r.category ||
                (rule.polarity === "exclude" && r.polarity === "exclude")) &&
              rule.source_start != null &&
              rule.source_end != null &&
              rule.source_start < r.source_end! &&
              rule.source_end > r.source_start!,
          )
        ) {
          stats.dropped_unverified++;
          continue;
        }
        const span: SourceSpan = {
          start: offset + r.source_start,
          end: offset + r.source_end,
          quote: text.slice(offset + r.source_start, offset + r.source_end),
        };
        const row: Requirement = {
          ...r,
          source_quote: span.quote,
          source_start: span.start,
          source_end: span.end,
          evidence_spans: [span],
        };
        const family = conflictFamily(row.claim_key);
        const single = ["budget", "timeline", "pages"].includes(family);
        if (
          (page.confidence ?? 100) < 65 ||
          clause.trim().endsWith("?") ||
          (row.status === "excluded" && hasHedge(clause))
        ) {
          row.status = "unclear";
          row.explanation =
            (page.confidence ?? 100) < 65
              ? "Low OCR confidence. Check the original image."
              : "The client has not committed to this decision. Confirm it before including it in scope.";
        }
        const key = identity(row);
        const existing = active.get(key);
        const replacement = existing ?? { row, latest: page.source_id };
        const answered =
          page.kind === "reply" &&
          page.decisions?.some(
            (decision) =>
              decision.start === span.start && decision.family === family,
          );
        const explicit = answered || isReplacement(clause, r);
        if (
          (explicit || page.revision) &&
          (row.status === "confirmed" || row.status === "excluded") &&
          row.provenance === "rules"
        ) {
          for (const [otherKey, entry] of active) {
            if (
              otherKey === key ||
              (!explicit && entry.latest === page.source_id)
            )
              continue;
            if (conflictFamily(entry.row.claim_key) !== family) continue;
            if (!single && entry.row.polarity === row.polarity) continue;
            entry.row.status = "superseded";
            entry.row.explanation = `Replaced by “${row.title}” in ${page.name}.`;
            entry.replacedBy = replacement;
            active.delete(otherKey);
          }
        }
        if (existing) {
          const spans = existing.row.evidence_spans!;
          if (!spans.some((s) => s.start === span.start && s.end === span.end))
            spans.push(span);
          if (
            (answered || existing.row.status === "unclear") &&
            (row.status === "confirmed" || row.status === "excluded")
          ) {
            existing.row = {
              ...row,
              evidence_spans: [span, ...spans.filter((s) => s !== span)],
            };
          }
          existing.latest = page.source_id;
        } else {
          entries.push(replacement);
          active.set(key, replacement);
        }
      }
    }
  }
  stats.dropped_unverified += pending.size;
  const requirements = entries.map((entry, i) => {
    entry.row.id = "req-" + String(i + 1).padStart(3, "0");
    return entry.row;
  });
  for (const entry of entries)
    if (entry.replacedBy) entry.row.superseded_by = entry.replacedBy.row.id;
  const conflicts = buildConflictLedger(requirements);
  const conflicted = new Set(
    conflicts.flatMap((c) => c.sides.map((s) => s.requirement_id)),
  );
  for (const row of requirements) {
    if (!conflicted.has(row.id)) continue;
    if (row.status !== "unclear") stats.demoted_to_unclear++;
    row.status = "unclear";
    row.explanation =
      "The evidence disagrees. Check both excerpts and confirm with the client.";
  }
  return { requirements, stats };
}
