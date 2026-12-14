/**
 * Safeguard 5 — Confirmed-only brief.
 * Only verified Confirmed requirements enter confirmed deliverables.
 */

import type {
  BriefSection,
  ChecklistItem,
  Conflict,
  Requirement,
} from "@/core/domain";
import { openConflictCategories } from "@/core/conflicts/ledger";

const SECTION_DEFS: Array<{
  id: string;
  heading: string;
  categories: Requirement["category"][];
}> = [
  {
    id: "overview",
    heading: "Project overview",
    categories: ["deliverable", "pages", "audience"],
  },
  {
    id: "confirmed",
    heading: "Confirmed requirements",
    categories: ["feature", "deliverable", "pages", "constraint"],
  },
  {
    id: "deliverables",
    heading: "Deliverables checklist",
    categories: ["deliverable", "feature", "pages"],
  },
  {
    id: "responsibilities",
    heading: "Responsibilities",
    categories: ["responsibility", "content"],
  },
  {
    id: "constraints",
    heading: "Constraints and timeline",
    categories: ["constraint", "timeline", "budget", "hosting"],
  },
  {
    id: "acceptance",
    heading: "Acceptance criteria",
    categories: ["acceptance"],
  },
];

export function buildBrief(
  requirements: Requirement[],
  conflicts: Conflict[] = [],
): BriefSection[] {
  const blocked = openConflictCategories(conflicts);

  const sections: BriefSection[] = SECTION_DEFS.map((def) => {
    const sectionBlocked = def.categories.some((c) => blocked.has(c));

    const confirmed = requirements.filter(
      (r) =>
        r.status === "confirmed" &&
        def.categories.includes(r.category) &&
        r.polarity === "include",
    );
    const excluded = requirements.filter(
      (r) =>
        r.status === "excluded" && def.categories.includes(r.category),
    );

    if (sectionBlocked) {
      const openNotes = conflicts
        .filter(
          (c) =>
            c.resolution === "open" && def.categories.includes(c.category),
        )
        .map((c) => `- Open conflict (${c.family}): ${c.explanation}`);
      return {
        id: def.id,
        heading: def.heading,
        body:
          openNotes.length > 0
            ? ["To be confirmed", ...openNotes].join("\n")
            : "To be confirmed",
        status: "to_be_confirmed" as const,
        related_requirement_ids: [],
      };
    }

    if (!confirmed.length && !excluded.length) {
      return {
        id: def.id,
        heading: def.heading,
        body: "To be confirmed",
        status: "to_be_confirmed" as const,
        related_requirement_ids: [],
      };
    }

    const lines = [
      ...confirmed.map((r) => `- ${r.title}`),
      ...excluded.map((r) => `- Excluded: ${r.title}`),
    ];

    return {
      id: def.id,
      heading: def.heading,
      body: lines.join("\n"),
      status: "confirmed" as const,
      related_requirement_ids: [...confirmed, ...excluded].map((r) => r.id),
    };
  });
  const later = requirements.filter((r) => r.intent === "deferred" && r.status === "unclear");
  if (later.length) {
    sections.push({
      id: "later",
      heading: "Later / Phase 2",
      status: "to_be_confirmed",
      body: ["Outside current delivery. Confirm timing before adding to scope.",
        ...later.map((r) => "- " + r.title)].join("\n"),
      related_requirement_ids: later.map((r) => r.id),
    });
  }
  return sections;
}

const CHECKLIST_CONFIRMED_CATEGORIES = new Set([
  "deliverable",
  "feature",
  "pages",
]);

export function buildChecklist(requirements: Requirement[]): ChecklistItem[] {
  const items: ChecklistItem[] = [];

  // Plan Wave 1 #3: confirmed checklist scope = deliverables/features (pages included)
  for (const r of requirements) {
    if (
      r.status === "confirmed" &&
      r.polarity === "include" &&
      CHECKLIST_CONFIRMED_CATEGORIES.has(r.category) &&
      r.intent !== "current_state" &&
      r.intent !== "preference"
    ) {
      items.push({
        id: `chk-${r.id}`,
        label: r.title,
        status: "confirmed",
        source_quote: r.source_quote,
        related_requirement_id: r.id,
        done: false,
      });
    } else if (r.status === "excluded") {
      items.push({
        id: `chk-${r.id}`,
        label: `Excluded: ${r.title}`,
        status: "confirmed",
        source_quote: r.source_quote,
        related_requirement_id: r.id,
        done: false,
      });
    }
  }

  // Unresolved appear as To be confirmed (editable), never as established scope
  for (const r of requirements) {
    if (r.status === "unclear" || r.status === "missing") {
      items.push({
        id: `chk-${r.id}`,
        label: r.title,
        status: "to_be_confirmed",
        source_quote: r.source_quote,
        related_requirement_id: r.id,
        done: false,
      });
    }
  }

  return items;
}

export function briefToPlainText(
  original: string,
  sections: BriefSection[],
): string {
  const parts = [
    "BriefReady Project Brief",
    "",
    "Original request",
    original.trim(),
    "",
  ];
  for (const s of sections) {
    const label =
      s.status === "confirmed" ? "Confirmed" : "To be confirmed";
    parts.push(`${s.heading} [${label}]`);
    parts.push(s.body);
    parts.push("");
  }
  parts.push(
    "Note: Only Confirmed items above are established scope. Unresolved fields remain To be confirmed.",
  );
  return parts.join("\n");
}
