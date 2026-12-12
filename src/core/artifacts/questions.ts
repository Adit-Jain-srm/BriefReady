import { GAP_CATEGORIES } from "@/core/rules/lexicon";
import type {
  AmbiguityHit,
  ClarificationQuestion,
  Conflict,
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

function openIds(
  requirements: Requirement[],
  conflicts: Conflict[],
): Set<string> {
  const ids = new Set<string>();
  for (const r of requirements) {
    if (r.status === "unclear" || r.status === "missing") ids.add(r.id);
  }
  for (const c of conflicts) {
    if (c.resolution === "open") {
      for (const s of c.sides) ids.add(s.requirement_id);
    }
  }
  return ids;
}

function openCategories(
  requirements: Requirement[],
  conflicts: Conflict[],
): Set<RequirementCategory> {
  const cats = new Set<RequirementCategory>();
  for (const r of requirements) {
    if (r.status === "unclear" || r.status === "missing") cats.add(r.category);
  }
  for (const c of conflicts) {
    if (c.resolution === "open") cats.add(c.category);
  }
  return cats;
}

/**
 * Build prioritised clarification questions.
 * Azure questions are kept only when they address an open Missing/Unclear/Conflict.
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
  conflicts: Conflict[] = [],
): ClarificationQuestion[] {
  const out: ClarificationQuestion[] = [];
  const seen = new Set<string>();
  const unresolvedIds = openIds(requirements, conflicts);
  const unresolvedCats = openCategories(requirements, conflicts);

  const add = (q: ClarificationQuestion) => {
    const key = q.question.toLowerCase().trim();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(q);
  };

  for (const c of conflicts) {
    if (c.resolution !== "open") continue;
    const mixed = c.sides.some((s) => s.polarity === "exclude");
    const labels = c.sides
      .map(
        (s) =>
          `"${mixed ? (s.polarity === "exclude" ? "Exclude " : "Include ") : ""}${s.title}"`,
      )
      .join(" vs ");
    add({
      id: `q-${out.length + 1}`,
      priority: 1,
      question: `Which is correct for ${c.family}: ${labels}?`,
      addresses: c.explanation,
      category: c.category,
      related_requirement_ids: c.sides.map((s) => s.requirement_id),
      editable: true,
    });
  }

  const confirmed = requirements.filter((r) => r.status === "confirmed");
  const coveredByConfirmed = (r: Requirement): boolean => {
    if (!r.source_quote) return false;
    const quote = r.source_quote.toLowerCase();
    return confirmed.some((c) => {
      const confirmedQuote = c.source_quote.toLowerCase();
      if (!confirmedQuote) return false;
      if (c.category !== r.category && c.category !== "deliverable") {
        return false;
      }
      return (
        confirmedQuote === quote ||
        confirmedQuote.includes(quote) ||
        quote.includes(confirmedQuote)
      );
    });
  };

  const askedCategories = new Set<RequirementCategory>();
  const disputed = new Set(
    conflicts.flatMap((c) => c.sides.map((side) => side.requirement_id)),
  );

  for (const r of requirements) {
    if (r.status !== "unclear" && r.status !== "missing") continue;
    if (disputed.has(r.id)) continue;
    // Skip Azure/rules restatements already covered by a Confirmed peer.
    if (r.status === "unclear" && coveredByConfirmed(r)) continue;
    // One template clarifying question per feature/deliverable category.
    if (
      r.status === "unclear" &&
      (r.category === "feature" || r.category === "deliverable") &&
      askedCategories.has(r.category)
    ) {
      continue;
    }

    const template = DEFAULT_QUESTIONS[r.category];
    const question =
      r.status === "unclear" && r.source_quote
        ? `Regarding "${r.source_quote}": ${template?.q ?? "What exactly is required?"}`
        : (template?.q ?? `Please clarify: ${r.title}`);

    add({
      id: `q-${out.length + 1}`,
      priority: template?.priority ?? 2,
      question,
      addresses: r.title,
      category: r.category,
      related_requirement_ids: [r.id],
      editable: true,
    });
    askedCategories.add(r.category);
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

  if (azureQuestions?.length) {
    for (const aq of azureQuestions) {
      if (!aq.question?.trim()) continue;
      const cat = aq.category;
      const addressesOpenCategory = cat ? unresolvedCats.has(cat) : false;
      const addressesText = (aq.addresses ?? "").toLowerCase();
      const addressesOpenId = [...unresolvedIds].some((id) =>
        addressesText.includes(id.toLowerCase()),
      );
      const addressesOpenTitle = requirements.some(
        (r) =>
          unresolvedIds.has(r.id) &&
          addressesText.includes(r.title.toLowerCase()),
      );

      // Gate: must map to an unresolved category or open item
      if (!addressesOpenCategory && !addressesOpenId && !addressesOpenTitle) {
        if (!cat && unresolvedCats.size === 0) continue;
        if (!cat) continue;
        continue;
      }

      const related = requirements
        .filter(
          (r) => unresolvedIds.has(r.id) && (cat ? r.category === cat : true),
        )
        .map((r) => r.id)
        .slice(0, 5);

      add({
        id: `q-${out.length + 1}`,
        priority: aq.priority ?? 2,
        question: aq.question.trim(),
        addresses: aq.addresses ?? "Azure-suggested clarification",
        category: cat ?? "other",
        related_requirement_ids: related,
        editable: true,
      });
    }
  }

  out.sort((a, b) => a.priority - b.priority);
  out.forEach((q, i) => {
    q.id = `q-${String(i + 1).padStart(3, "0")}`;
  });

  return out.slice(0, 12);
}
