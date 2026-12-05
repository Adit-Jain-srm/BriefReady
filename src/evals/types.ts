import { z } from "zod";

export const evalExpectationSchema = z.object({
  /** Claim keys that must appear with the given status (when status set). */
  must_have_claims: z
    .array(
      z.object({
        claim_key: z.string(),
        status: z
          .enum(["confirmed", "unclear", "missing", "excluded"])
          .optional(),
        polarity: z.enum(["include", "exclude"]).optional(),
      }),
    )
    .default([]),
  /** Claim keys that must not be confirmed. */
  must_not_confirm: z.array(z.string()).default([]),
  /** Every confirmed/unclear/excluded quote must ⊆ source (always enforced). */
  enforce_quote_invariant: z.boolean().default(true),
  min_open_conflicts: z.number().int().nonnegative().optional(),
  max_invented_brief_lines: z.number().int().nonnegative().optional(),
  /** For reply cases */
  reply_answer_ok: z.boolean().optional(),
  /** For drift cases */
  min_added: z.number().int().nonnegative().optional(),
});

export const evalCaseSchema = z.object({
  id: z.string(),
  title: z.string(),
  tags: z.array(z.string()).default([]),
  request: z.string().min(12),
  azure_proposal: z
    .object({
      candidates: z.array(
        z.object({
          title: z.string(),
          category: z.string(),
          proposed_status: z.enum([
            "confirmed",
            "unclear",
            "missing",
            "excluded",
          ]),
          source_quote: z.string(),
          explanation: z.string().default(""),
          missing_details: z.array(z.string()).optional(),
          polarity: z.enum(["include", "exclude"]).optional(),
          claim_key: z.string().optional(),
        }),
      ),
      questions: z
        .array(
          z.object({
            question: z.string(),
            priority: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
            addresses: z.string().optional(),
            category: z.string().optional(),
          }),
        )
        .optional(),
    })
    .optional(),
  reply: z
    .object({
      question_category: z.string(),
      answer_text: z.string(),
    })
    .optional(),
  revised_request: z.string().optional(),
  expect: evalExpectationSchema,
});

export type EvalCase = z.input<typeof evalCaseSchema>;
export type EvalExpectation = z.input<typeof evalExpectationSchema>;
export type EvalCaseParsed = z.infer<typeof evalCaseSchema>;

export interface EvalFailure {
  case_id: string;
  check: string;
  detail: string;
}

export interface EvalCaseResult {
  id: string;
  title: string;
  ok: boolean;
  failures: EvalFailure[];
}
