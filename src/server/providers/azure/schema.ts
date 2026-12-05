import { z } from "zod";

const categorySchema = z.enum([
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

const statusSchema = z.enum(["confirmed", "unclear", "missing", "excluded"]);

export const azureProposalSchema = z.object({
  candidates: z
    .array(
      z.object({
        title: z.string().min(1).max(200),
        category: categorySchema,
        proposed_status: statusSchema,
        source_quote: z.string(),
        explanation: z.string().max(500).default(""),
        missing_details: z.array(z.string()).optional(),
        polarity: z.enum(["include", "exclude"]).optional(),
        claim_key: z.string().optional(),
      }),
    )
    .max(40)
    .default([]),
  questions: z
    .array(
      z.preprocess((value) => {
        // Models often return bare strings; normalize before strict parse.
        if (typeof value === "string") {
          return { question: value.slice(0, 400), priority: 2 as const };
        }
        if (value && typeof value === "object" && !Array.isArray(value)) {
          const row = value as Record<string, unknown>;
          const question =
            typeof row.question === "string"
              ? row.question
              : typeof row.text === "string"
                ? row.text
                : typeof row.prompt === "string"
                  ? row.prompt
                  : undefined;
          if (typeof question === "string") {
            return { ...row, question: question.slice(0, 400) };
          }
        }
        return value;
      }, z.object({
        question: z.string().min(1).max(400),
        priority: z
          .union([z.literal(1), z.literal(2), z.literal(3)])
          .optional(),
        addresses: z.string().optional(),
        category: categorySchema.optional(),
      })),
    )
    .max(12)
    .optional(),
});

export type AzureProposalParsed = z.infer<typeof azureProposalSchema>;
