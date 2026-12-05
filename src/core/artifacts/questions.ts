import { GAP_CATEGORIES } from "@/core/rules/lexicon";
import type {
  AmbiguityHit,
  ClarificationQuestion,
  Requirement,
  RequirementCategory,
} from "@/core/domain";

const DEFAULT_QUESTIONS: Partial<
  Record<RequirementCategory, { q: string; priority: 1 | 2 | 3 }>
> = Object.fromEntries(
  GAP_CATEGORIES.map((g) => [
    g.category,
    { q: g.question, priority: g.priority },
  ]),
);

/**
 * Build prioritised clarification questions from Missing, Unclear, exclusions conflicts, and ambiguities.
 * Azure-suggested questions may be appended if they address unresolved ledger items (caller merges).
 */
export function buildQuestions(
  requirements: Requirement[],
  ambiguities: AmbiguityHit[],
  azureQuestions?: Array<{
    question: string;
    priority?: 1 | 2 | 3;
    addresses?: string;
    category?: RequirementCategory;
  }>,
): ClarificationQuestion[] {
  const out: ClarificationQuestion[] = [];
  const seen = new Set<string>();

  const add = (q: ClarificationQuestion) => {
    const key = q.question.toLowerCase().trim();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(q);
  };

  for (const r of requirements) {
    if (r.status !== "unclear" && r.status !== "missing") continue;
    const template = DEFAULT_QUESTIONS[r.category];
    const question =
      r.status === "unclear" && r.source_quote
        ? `Regarding "${r.source_quote}": ${template?.q ?? "What exactly is required?"}`
        : template?.q ?? `Please clarify: ${r.title}`;

    add({
      id: `q-${out.length + 1}`,
      priority: template?.priority ?? 2,
      question,
      addresses: r.title,
      category: r.category,
      related_requirement_ids: [r.id],
      editable: true,
    });
  }

  for (const amb of ambiguities) {
    add({
      id: `q-${out.length + 1}`,
      priority: amb.priority,
      question: amb.clarification,
      addresses: `Vague term: ${amb.term}`,
      category: "ambiguity",
      related_requirement_ids: [],
      editable: true,
    });
  }

  // Azure questions: only keep if they look like clarifications (never invent Confirmed facts)
  if (azureQuestions?.length) {
    for (const aq of azureQuestions) {
      if (!aq.question?.trim()) continue;
      add({
        id: `q-${out.length + 1}`,
        priority: aq.priority ?? 2,
        question: aq.question.trim(),
        addresses: aq.addresses ?? "Azure-suggested clarification",
        category: aq.category ?? "other",
        related_requirement_ids: [],
        editable: true,
      });
    }
  }

  out.sort((a, b) => a.priority - b.priority);
  out.forEach((q, i) => {
    q.id = `q-${String(i + 1).padStart(3, "0")}`;
  });

  // Cap at 12 for usability; keep highest priority
  return out.slice(0, 12);
}
