import { z } from "zod";
import {
  analysisResultSchema,
  buildClientMessage,
  type ClientMessage,
} from "@/core";

const composeInputSchema = z.object({
  analysis: analysisResultSchema,
  question_ids: z.array(z.string().min(1)).max(100).optional(),
});

export type ComposeUseCaseResult =
  | { ok: true; message: ClientMessage }
  | { ok: false; status: number; error: string };

export function runCompose(body: unknown): ComposeUseCaseResult {
  const parsed = composeInputSchema.safeParse(body);
  if (!parsed.success) {
    return {
      ok: false,
      status: 400,
      error: parsed.error.issues[0]?.message ?? "Invalid compose payload",
    };
  }

  const questionIds =
    parsed.data.question_ids ??
    parsed.data.analysis.questions.map((question) => question.id);

  const knownIds = new Set([
    ...parsed.data.analysis.questions.map((question) => question.id),
    ...parsed.data.analysis.commercial.items.map((item) => item.question_id),
  ]);
  const unknown = questionIds.find((id) => !knownIds.has(id));
  if (unknown) {
    return {
      ok: false,
      status: 400,
      error: `Unknown question id: ${unknown}`,
    };
  }

  return {
    ok: true,
    message: buildClientMessage(parsed.data.analysis, questionIds),
  };
}
