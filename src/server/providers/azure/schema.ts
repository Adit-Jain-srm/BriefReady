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
      z.object({
        question: z.string().min(1).max(400),
        priority: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
        addresses: z.string().optional(),
        category: categorySchema.optional(),
      }),
    )
    .max(12)
    .optional(),
});

export type AzureProposalParsed = z.infer<typeof azureProposalSchema>;
