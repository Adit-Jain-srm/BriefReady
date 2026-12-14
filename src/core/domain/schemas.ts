import { z } from "zod";
import { withCommercial, MAX_ANSWER } from "../commercial/evaluate";
import { termIds } from "../commercial/terms";
import {
  assembleEvidence,
  documentsSchema,
  MAX_EVIDENCE_CHARS,
  MAX_PAGES,
  sourceAt,
  sourcePageSchema,
  validOcrBoundary,
} from "../evidence/sources";
import { evidenceCorpus, REPLY_SEPARATOR } from "../evidence/corpus";

export const requirementStatusSchema = z.enum([
  "confirmed",
  "unclear",
  "missing",
  "excluded",
  "superseded",
]);

export const requirementCategorySchema = z.enum([
  "deliverable",
  "pages",
  "feature",
  "timeline",
  "content",
  "responsibility",
  "constraint",
  "budget",
  "acceptance",
  "design",
  "audience",
  "hosting",
  "ambiguity",
  "other",
]);

export const provenanceSchema = z.enum([
  "rules",
  "azure",
  "azure+verified",
  "manual",
  "client_reply",
]);

export const polaritySchema = z.enum(["include", "exclude"]);

export const requirementSchema = z.object({
  id: z.string(),
  title: z.string(),
  category: requirementCategorySchema,
  status: requirementStatusSchema,
  source_quote: z.string(),
  evidence_spans: z
    .array(
      z.object({
        start: z.number().int().nonnegative(),
        end: z.number().int().positive(),
        quote: z.string().min(1),
      }),
    )
    .optional(),
  superseded_by: z.string().optional(),
  source_start: z.number().int().nullable(),
  source_end: z.number().int().nullable(),
  explanation: z.string(),
  missing_details: z.array(z.string()),
  provenance: provenanceSchema,
  polarity: polaritySchema,
  claim_key: z.string(),
  intent: z
    .enum([
      "deliverable",
      "feature",
      "constraint",
      "exclusion",
      "preference",
      "current_state",
      "deferred",
      "other",
    ])
    .optional(),
});

export const ambiguityHitSchema = z.object({
  id: z.string(),
  term: z.string(),
  quote: z.string(),
  start: z.number().int(),
  end: z.number().int(),
  explanation: z.string(),
  clarification: z.string(),
  priority: z.union([z.literal(1), z.literal(2), z.literal(3)]),
});

export const clarificationQuestionSchema = z.object({
  id: z.string(),
  priority: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  question: z.string(),
  addresses: z.string(),
  category: requirementCategorySchema,
  related_requirement_ids: z.array(z.string()),
  editable: z.boolean(),
});

export const briefSectionSchema = z.object({
  id: z.string(),
  heading: z.string(),
  body: z.string(),
  status: z.enum(["confirmed", "to_be_confirmed"]),
  related_requirement_ids: z.array(z.string()),
});

export const checklistItemSchema = z.object({
  id: z.string(),
  label: z.string(),
  status: z.enum(["confirmed", "to_be_confirmed"]),
  source_quote: z.string(),
  related_requirement_id: z.string().nullable(),
  done: z.boolean(),
});

export const gapRadarCellSchema = z.object({
  category: requirementCategorySchema,
  label: z.string(),
  coverage: z.enum(["confirmed", "unclear", "missing", "excluded"]),
  note: z.string(),
});

export const conflictSideSchema = z.object({
  requirement_id: z.string(),
  title: z.string(),
  claim_key: z.string(),
  source_quote: z.string(),
  source_start: z.number().int().nullable(),
  source_end: z.number().int().nullable(),
  polarity: polaritySchema,
  status: requirementStatusSchema,
});

export const conflictSchema = z.object({
  id: z.string(),
  family: z.string(),
  category: requirementCategorySchema,
  resolution: z.enum(["open", "chosen_by_user", "confirmed_by_client"]),
  sides: z.array(conflictSideSchema).min(2),
  explanation: z.string(),
  chosen_side_index: z.number().int().nullable(),
});

export const analysisMetaSchema = z.object({
  mode: z.enum(["hybrid", "rules-only"]),
  azure_attempted: z.boolean(),
  azure_ok: z.boolean(),
  azure_error: z.string().nullable(),
  provider_id: z.string().default("none"),
  provider_ok: z.boolean().default(false),
  dropped_unverified: z.number().int(),
  demoted_to_unclear: z.number().int(),
  open_conflicts: z.number().int(),
  input_length: z.number().int(),
  analysed_at: z.string(),
  quote_repair_attempted: z.boolean(),
  quote_repair_fixed: z.number().int(),
  unused_clause_count: z.number().int(),
});

export const coverageSpanSchema = z.object({
  start: z.number().int(),
  end: z.number().int(),
  text: z.string(),
  covered: z.boolean(),
  related_term_ids: z.array(z.enum(termIds)).optional(),
  related_requirement_ids: z.array(z.string()),
});

export const coverageReportSchema = z.object({
  spans: z.array(coverageSpanSchema),
  covered_chars: z.number().int(),
  total_meaningful_chars: z.number().int(),
  coverage_ratio: z.number(),
  unused: z.array(coverageSpanSchema),
});

export const inventionVerdictSchema = z.enum([
  "backed",
  "partial",
  "invented",
  "contradictory",
  "placeholder",
]);

export const inventionAuditItemSchema = z.object({
  section_id: z.string(),
  line: z.string(),
  verdict: inventionVerdictSchema,
  related_requirement_ids: z.array(z.string()),
  note: z.string(),
});

export const inventionAuditReportSchema = z.object({
  items: z.array(inventionAuditItemSchema),
  summary: z.object({
    backed: z.number().int(),
    partial: z.number().int(),
    invented: z.number().int(),
    contradictory: z.number().int(),
    placeholder: z.number().int(),
  }),
});

export const readinessScoreSchema = z.object({
  score: z.number().int().min(0).max(100),
  band: z.enum(["not_ready", "needs_clarification", "ready_to_plan"]),
  confirmed_weight: z.number(),
  total_weight: z.number(),
  open_labels: z.array(z.string()),
});

export const analysisDependencyGraphSchema = z.object({
  nodes: z.array(
    z.object({
      id: z.string(),
      ref_id: z.string(),
      kind: z.enum(["requirement", "question", "conflict"]),
      label: z.string(),
      status: z.enum(["resolved", "unresolved", "blocked"]),
    }),
  ),
  edges: z.array(
    z.object({
      from: z.string(),
      to: z.string(),
      kind: z.enum(["resolves", "blocks"]),
    }),
  ),
  cycles: z.array(z.array(z.string())).optional(),
});

export const analysisClarificationPlanSchema = z.object({
  question_ids: z.array(z.string()),
  estimated_score: z.number().int().min(0).max(100),
  target_band: z.enum(["not_ready", "needs_clarification", "ready_to_plan"]),
});

export const analysisResultSchema = z
  .object({
    original_request: z.string(),
    source_pages: z
      .array(sourcePageSchema)
      .min(1)
      .max(MAX_PAGES + 2)
      .optional(),
    reply_evidence: z.string().optional(),
    commercial_answers: z
      .partialRecord(z.enum(termIds), z.string().trim().min(1).max(MAX_ANSWER))
      .optional(),
    requirements: z.array(requirementSchema),
    conflicts: z.array(conflictSchema),
    ambiguities: z.array(ambiguityHitSchema),
    gaps: z.array(gapRadarCellSchema),
    questions: z.array(clarificationQuestionSchema),
    brief: z.array(briefSectionSchema),
    checklist: z.array(checklistItemSchema),
    coverage: coverageReportSchema,
    invention_audit: inventionAuditReportSchema,
    readiness: readinessScoreSchema,
    dependency_graph: analysisDependencyGraphSchema.default({
      nodes: [],
      edges: [],
      cycles: [],
    }),
    clarification_plan: analysisClarificationPlanSchema.default({
      question_ids: [],
      estimated_score: 0,
      target_band: "not_ready",
    }),
    meta: analysisMetaSchema,
  })
  .refine((result) => {
    const pages = result.source_pages;
    if (!pages)
      return !result.requirements.some(
        (r) => r.evidence_spans || r.status === "superseded",
      );
    const text = evidenceCorpus(result);
    if (pages.at(-1)?.end !== text.length) return false;
    if (
      !pages.every((p, i) => {
        if (p.end <= p.start || p.end > text.length) return false;
        if (!validOcrBoundary(p, text.slice(p.start, p.end))) return false;
        if (
          p.decisions &&
          (p.kind !== "reply" ||
            p.decisions.some((d) => d.start < p.start || d.start >= p.end))
        )
          return false;
        if (p.kind === "reply")
          return (
            i === pages.length - 1 &&
            p.start ===
              result.original_request.length + REPLY_SEPARATOR.length &&
            pages[i - 1]?.end === result.original_request.length
          );
        if (p.end > result.original_request.length) return false;
        if (i === 0) return p.start === 0;
        return text.slice(pages[i - 1].end, p.start) === "\n\n";
      })
    )
      return false;
    return result.requirements.every((r) => {
      if (!r.source_quote)
        return !r.evidence_spans?.length && r.status === "missing";
      const spans = r.evidence_spans;
      return (
        spans?.length &&
        spans[0].start === r.source_start &&
        spans[0].end === r.source_end &&
        spans[0].quote === r.source_quote &&
        spans.every(
          (s) =>
            sourceAt(pages, s.start, s.end) &&
            text.slice(s.start, s.end) === s.quote,
        )
      );
    });
  }, "Invalid source citation.")
  .transform((result) => withCommercial(result));

export const MAX_REQUEST_CHARS = 20_000;
export const MIN_REQUEST_CHARS = 12;

export const analyzeInputSchema = z.object({
  request: z
    .string()
    .trim()
    .min(
      MIN_REQUEST_CHARS,
      `Request must be at least ${MIN_REQUEST_CHARS} characters.`,
    )
    .max(
      MAX_REQUEST_CHARS,
      `Request must be at most ${MAX_REQUEST_CHARS} characters.`,
    ),
});

export const intakeSchema = z
  .object({
    request: z.string().trim().max(MAX_REQUEST_CHARS).default(""),
    sources: documentsSchema.default([]),
    recover: z.boolean().optional(),
    replies: z.object({
      text: z.string().min(1).max(MAX_EVIDENCE_CHARS),
      decisions: sourcePageSchema.shape.decisions,
    }).optional(),
  })
  .superRefine(({ request, sources }, ctx) => {
    if (!sources.length) {
      const result = analyzeInputSchema.safeParse({ request });
      if (!result.success)
        ctx.addIssue({
          code: "custom",
          message: result.error.issues[0].message,
        });
      return;
    }
    const { text } = assembleEvidence(request, sources);
    if (text.length > MAX_EVIDENCE_CHARS)
      ctx.addIssue({
        code: "custom",
        message: `Use at most ${MAX_EVIDENCE_CHARS} characters across your sources.`,
      });
  });

export type AnalyzeInput = z.infer<typeof analyzeInputSchema>;
