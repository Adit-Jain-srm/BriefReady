import { z } from "zod";
import { analyzeInputSchema, type AnalysisResult } from "@/core/domain";
import { analyzeRequest } from "@/core/pipeline/analyze";
import { compareAnalyses } from "@/core/drift/compare";
import { analyzeImpact } from "@/core/impact/analyze";
import { buildWorkPack } from "@/core/work-pack/build";
import { citations } from "@/core/evidence/citations";

export const tools = {
  briefready_analyze:
    "Analyse requirements with their evidence, status and conflicts.",
  briefready_get_gaps: "Inspect project coverage and open commercial risks.",
  briefready_get_questions:
    "Retrieve clarification questions, priorities and the suggested plan.",
  briefready_compare:
    "Preview changes and their impact against a baseline. Never adopts the revision.",
  briefready_get_work_pack:
    "Generate tasks with requirement IDs and quotes from confirmed work.",
} as const;
export type ToolName = keyof typeof tools;
const text = analyzeInputSchema.shape.request;
const project = z
  .literal(true)
  .optional()
  .describe("Use the explicitly connected saved project.");
export const requestInput = z.strictObject({
  request: text.optional(),
  project,
});
export const compareInput = z.strictObject({
  baseline: text.optional(),
  revised: text,
  project,
});
export const connectedInput = z.strictObject({
  tool: z.enum(Object.keys(tools) as ToolName[]),
  revised: text.optional(),
});

// Both transports return a projection. Never accept a ledger, task or status from a tool caller.
export function projectResult(
  tool: ToolName,
  result: AnalysisResult,
  revised?: string,
): Record<string, unknown> {
  switch (tool) {
    case "briefready_analyze":
      return {
        mode: result.meta.mode,
        readiness: result.readiness,
        requirements: result.requirements.map((row) => ({
          id: row.id,
          title: row.title,
          category: row.category,
          status: row.status,
          source_quote: row.source_quote,
          start: row.source_start,
          end: row.source_end,
          superseded_by: row.superseded_by,
          citations: citations(row, result.source_pages).map(
            ({ span, label }) => ({ ...span, source: label }),
          ),
        })),
        conflicts: result.conflicts,
      };
    case "briefready_get_gaps":
      return {
        readiness: result.readiness,
        gaps: result.gaps,
        missing: result.requirements
          .filter((r) => r.status === "missing")
          .map((r) => r.title),
        commercial: result.commercial.items.filter((term) => term.question),
      };
    case "briefready_get_questions":
      return {
        plan: result.clarification_plan,
        questions: result.questions,
        commercial: result.commercial.items
          .filter((term) => term.question)
          .map(({ question_id, priority, question, impact }) => ({
            question_id,
            priority,
            question,
            impact,
          })),
      };
    case "briefready_compare": {
      const request = text.parse(revised);
      // Flattening unchanged files would lose revision order, OCR and replies.
      const next =
        request === result.original_request ? result : analyzeRequest(request);
      const report = compareAnalyses(result, next);
      return {
        summary: report.summary,
        impact: analyzeImpact(result, next, report),
        changes: report.items.filter((item) => item.kind !== "unchanged"),
      };
    }
    case "briefready_get_work_pack":
      return { tasks: buildWorkPack(result).tasks };
  }
}
