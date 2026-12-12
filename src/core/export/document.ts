/**
 * Framework-neutral export AST for renderers such as Markdown, PDF, or DOCX.
 */

import { commercialLines, commercialHeading } from "@/core/commercial/summary";
import { evidenceIndex } from "@/core/evidence/citations";
import type { AcceptanceCriterion } from "@/core/acceptance/build";
import type { AnalysisResult } from "@/core/domain";
import type { WorkPack } from "@/core/work-pack/build";

export interface ExportParagraphNode {
  type: "paragraph";
  text: string;
}

export interface ExportListItemNode {
  type: "list_item";
  text: string;
  status: string | null;
  requirement_ids: string[];
  evidence_quotes: string[];
}

export interface ExportListNode {
  type: "list";
  ordered: boolean;
  items: ExportListItemNode[];
}

export type ExportBlockNode = ExportParagraphNode | ExportListNode;

export interface ExportSectionNode {
  type: "section";
  id: string;
  heading: string;
  children: ExportBlockNode[];
}

export interface ExportDocument {
  type: "document";
  version: 1;
  title: string;
  metadata: {
    readiness_score: number;
    readiness_band: AnalysisResult["readiness"]["band"];
    snapshot_hash: string | null;
  };
  children: ExportSectionNode[];
}

export interface BuildExportDocumentOptions {
  snapshotHash?: string;
  acceptance?: AcceptanceCriterion[];
  workPack?: WorkPack;
}

function listSection(
  id: string,
  heading: string,
  items: ExportListItemNode[],
  emptyText: string,
  ordered = false,
): ExportSectionNode {
  return {
    type: "section",
    id,
    heading,
    children:
      items.length > 0
        ? [{ type: "list", ordered, items }]
        : [{ type: "paragraph", text: emptyText }],
  };
}

export function buildExportDocument(
  analysis: AnalysisResult,
  options: BuildExportDocumentOptions = {},
): ExportDocument {
  const confirmed = analysis.requirements
    .filter(
      (requirement) =>
        requirement.status === "confirmed" &&
        requirement.polarity === "include",
    )
    .sort((a, b) => a.claim_key.localeCompare(b.claim_key))
    .map((requirement) => ({
      type: "list_item" as const,
      text: requirement.title,
      status: requirement.status,
      requirement_ids: [requirement.id],
      evidence_quotes: requirement.source_quote
        ? [requirement.source_quote]
        : [],
    }));

  const excluded = analysis.requirements
    .filter((requirement) => requirement.status === "excluded")
    .sort((a, b) => a.claim_key.localeCompare(b.claim_key))
    .map((requirement) => ({
      type: "list_item" as const,
      text: requirement.title,
      status: requirement.status,
      requirement_ids: [requirement.id],
      evidence_quotes: requirement.source_quote
        ? [requirement.source_quote]
        : [],
    }));

  const questions = analysis.questions.map((question) => ({
    type: "list_item" as const,
    text: question.question,
    status: "to_be_confirmed",
    requirement_ids: [...question.related_requirement_ids],
    evidence_quotes: [],
  }));

  const conflicts = analysis.conflicts
    .filter((conflict) => conflict.resolution === "open")
    .map((conflict) => ({
      type: "list_item" as const,
      text: conflict.explanation,
      status: conflict.resolution,
      requirement_ids: conflict.sides.map((side) => side.requirement_id),
      evidence_quotes: conflict.sides
        .map((side) => side.source_quote)
        .filter((quote) => quote.length > 0),
    }));

  const briefSections: ExportSectionNode[] = analysis.brief.map((section) => ({
    type: "section",
    id: `brief-${section.id}`,
    heading: section.heading,
    children: [
      {
        type: "paragraph",
        text: section.body,
      },
    ],
  }));

  const children: ExportSectionNode[] = [
    ...briefSections,
    listSection(
      "confirmed-scope",
      "Confirmed scope",
      confirmed,
      "No confirmed scope.",
    ),
    listSection(
      "exclusions",
      "Confirmed exclusions",
      excluded,
      "No confirmed exclusions.",
    ),
    listSection(
      "clarifications",
      "Clarifications required",
      questions,
      "No open clarification questions.",
      true,
    ),
    listSection("conflicts", "Open conflicts", conflicts, "No open conflicts."),
    listSection(
      "commercial",
      commercialHeading(analysis.commercial),
      commercialLines(analysis.commercial).map((text) => ({
        type: "list_item" as const,
        text,
        status: null,
        requirement_ids: [],
        evidence_quotes: [],
      })),
      "",
    ),
  ];

  const evidence = evidenceIndex(analysis);
  if (evidence.length)
    children.push(
      listSection(
        "sources",
        "Source evidence",
        evidence.map(({ id, location, quote, status }) => ({
          type: "list_item",
          text: location,
          status,
          requirement_ids: [id],
          evidence_quotes: [quote],
        })),
        "",
      ),
    );
  if (options.acceptance) {
    children.push(
      listSection(
        "acceptance",
        "Acceptance criteria",
        options.acceptance.map((criterion) => ({
          type: "list_item",
          text: criterion.description,
          status: criterion.status,
          requirement_ids: [...criterion.requirement_ids],
          evidence_quotes: [...criterion.evidence_quotes],
        })),
        "No acceptance criteria.",
      ),
    );
  }

  if (options.workPack) {
    children.push(
      listSection(
        "work-pack",
        "Work pack",
        options.workPack.tasks.map((task) => ({
          type: "list_item",
          text: task.title,
          status: null,
          requirement_ids: [...task.requirement_ids],
          evidence_quotes: [...task.evidence_quotes],
        })),
        "No work tasks.",
        true,
      ),
    );
  }

  return {
    type: "document",
    version: 1,
    title: "BriefReady Project Brief",
    metadata: {
      readiness_score: analysis.readiness.score,
      readiness_band: analysis.readiness.band,
      snapshot_hash: options.snapshotHash ?? null,
    },
    children,
  };
}
