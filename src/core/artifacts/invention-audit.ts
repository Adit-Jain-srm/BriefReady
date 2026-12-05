/**
 * Downstream brief invention audit.
 * Classifies each brief content line against the verified ledger.
 */

import type { BriefSection, Requirement } from "@/core/domain";

export type InventionVerdict =
  | "backed"
  | "partial"
  | "invented"
  | "contradictory"
  | "placeholder";

export interface InventionAuditItem {
  section_id: string;
  line: string;
  verdict: InventionVerdict;
  related_requirement_ids: string[];
  note: string;
}

export interface InventionAuditReport {
  items: InventionAuditItem[];
  summary: Record<InventionVerdict, number>;
}

function normalizeTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 3);
}

function tokenOverlap(a: string[], b: string[]): number {
  if (!a.length || !b.length) return 0;
  const setB = new Set(b);
  let hit = 0;
  for (const t of a) if (setB.has(t)) hit += 1;
  return hit / a.length;
}

export function auditBriefInvention(
  sections: BriefSection[],
  requirements: Requirement[],
): InventionAuditReport {
  const confirmed = requirements.filter(
    (r) => r.status === "confirmed" || r.status === "unclear",
  );
  const excluded = requirements.filter((r) => r.status === "excluded");

  const items: InventionAuditItem[] = [];

  for (const section of sections) {
    const lines = section.body
      .split("\n")
      .map((l) => l.replace(/^[-*]\s*/, "").trim())
      .filter(Boolean);

    for (const line of lines) {
      if (/^to be confirmed$/i.test(line) || /^open conflict/i.test(line)) {
        items.push({
          section_id: section.id,
          line,
          verdict: "placeholder",
          related_requirement_ids: [],
          note: "Unresolved placeholder — not treated as invented scope.",
        });
        continue;
      }

      const lineTokens = normalizeTokens(line);
      let best: {
        id: string;
        score: number;
        excluded: boolean;
      } | null = null;

      for (const r of [...confirmed, ...excluded]) {
        const corpus = normalizeTokens(
          `${r.title} ${r.source_quote} ${r.explanation}`,
        );
        const score = Math.max(
          tokenOverlap(lineTokens, corpus),
          tokenOverlap(corpus, lineTokens),
        );
        if (!best || score > best.score) {
          best = {
            id: r.id,
            score,
            excluded: r.status === "excluded",
          };
        }
      }

      if (!best || best.score < 0.2) {
        items.push({
          section_id: section.id,
          line,
          verdict: "invented",
          related_requirement_ids: [],
          note: "No verified ledger support for this brief line.",
        });
        continue;
      }

      if (best.excluded && best.score >= 0.45) {
        items.push({
          section_id: section.id,
          line,
          verdict: "contradictory",
          related_requirement_ids: [best.id],
          note: "Brief line aligns with an Excluded requirement.",
        });
        continue;
      }

      if (best.score >= 0.55) {
        items.push({
          section_id: section.id,
          line,
          verdict: "backed",
          related_requirement_ids: [best.id],
          note: "Supported by verified ledger entry.",
        });
      } else {
        items.push({
          section_id: section.id,
          line,
          verdict: "partial",
          related_requirement_ids: [best.id],
          note: "Weak overlap with ledger; review before treating as scope.",
        });
      }
    }
  }

  const summary: Record<InventionVerdict, number> = {
    backed: 0,
    partial: 0,
    invented: 0,
    contradictory: 0,
    placeholder: 0,
  };
  for (const i of items) summary[i.verdict] += 1;

  return { items, summary };
}
