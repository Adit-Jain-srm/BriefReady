import { z } from "zod";

const CATEGORIES = [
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
] as const;

const categorySchema = z.enum(CATEGORIES);
const statusSchema = z.enum(["confirmed", "unclear", "missing", "excluded"]);

function normalizePolarity(value: unknown): "include" | "exclude" | undefined {
  if (value == null || value === "") return undefined;
  const raw = String(value).trim().toLowerCase();
  if (
    raw === "exclude" ||
    raw === "excluded" ||
    raw === "exclusion" ||
    raw === "omit" ||
    raw === "negative"
  ) {
    return "exclude";
  }
  if (
    raw === "include" ||
    raw === "included" ||
    raw === "inclusion" ||
    raw === "positive"
  ) {
    return "include";
  }
  // Models sometimes echo proposed_status into polarity — ignore junk.
  return undefined;
}

function normalizeStatus(value: unknown): z.infer<typeof statusSchema> {
  if (typeof value !== "string") return "unclear";
  const raw = value.trim().toLowerCase();
  if (raw === "confirmed" || raw === "confirm") return "confirmed";
  if (raw === "missing" || raw === "absent") return "missing";
  if (
    raw === "excluded" ||
    raw === "exclude" ||
    raw === "omitted" ||
    raw === "rejected"
  ) {
    return "excluded";
  }
  return "unclear";
}

function normalizeCategory(value: unknown): z.infer<typeof categorySchema> {
  if (typeof value !== "string") return "other";
  const raw = value.trim().toLowerCase();
  return (CATEGORIES as readonly string[]).includes(raw)
    ? (raw as z.infer<typeof categorySchema>)
    : "other";
}

const candidateSchema = z.preprocess((value) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  const row = value as Record<string, unknown>;
  const polarity = normalizePolarity(row.polarity);
  const proposed_status = normalizeStatus(row.proposed_status);
  // If polarity was "excluded" style and status was vague, align exclusion.
  const alignedStatus =
    polarity === "exclude" && proposed_status === "unclear"
      ? ("excluded" as const)
      : proposed_status;
  return {
    ...row,
    title:
      typeof row.title === "string"
        ? row.title.slice(0, 200)
        : typeof row.name === "string"
          ? row.name.slice(0, 200)
          : row.title,
    category: normalizeCategory(row.category),
    proposed_status: alignedStatus,
    source_quote:
      typeof row.source_quote === "string"
        ? row.source_quote
        : typeof row.quote === "string"
          ? row.quote
          : "",
    explanation:
      typeof row.explanation === "string"
        ? row.explanation.slice(0, 500)
        : "",
    polarity,
  };
}, z.object({
  title: z.string().min(1).max(200),
  category: categorySchema,
  proposed_status: statusSchema,
  source_quote: z.string(),
  explanation: z.string().max(500).default(""),
  missing_details: z.array(z.string()).optional(),
  polarity: z.enum(["include", "exclude"]).optional(),
  claim_key: z.string().optional(),
}));

export const azureProposalSchema = z.object({
  candidates: z.array(candidateSchema).max(40).default([]),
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
            return {
              ...row,
              question: question.slice(0, 400),
              category: row.category
                ? normalizeCategory(row.category)
                : undefined,
            };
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
