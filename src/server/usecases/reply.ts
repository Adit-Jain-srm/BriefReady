import { z } from "zod";
import {
  analysisResultSchema,
  type AnalysisResult,
} from "@/core";
import {
  applyReply,
  chooseConflictSide,
  type ApplyReplyResult,
} from "@/core/reply/apply";

const replyInputSchema = z.object({
  analysis: analysisResultSchema,
  answers: z
    .array(
      z.object({
        question_id: z.string().min(1),
        answer_text: z.string(),
      }),
    )
    .default([]),
  reply_text: z.string().optional(),
  choose_conflict: z
    .object({
      conflict_id: z.string().min(1),
      side_index: z.number().int().nonnegative(),
    })
    .optional(),
});

export type ReplyUseCaseResult =
  | {
      ok: true;
      result: ApplyReplyResult | { analysis: AnalysisResult };
    }
  | { ok: false; status: number; error: string };

export async function runReply(body: unknown): Promise<ReplyUseCaseResult> {
  const parsed = replyInputSchema.safeParse(body);
  if (!parsed.success) {
    return {
      ok: false,
      status: 400,
      error: parsed.error.issues[0]?.message ?? "Invalid reply payload",
    };
  }

  try {
    let analysis = parsed.data.analysis;

    if (parsed.data.choose_conflict) {
      analysis = chooseConflictSide(
        analysis,
        parsed.data.choose_conflict.conflict_id,
        parsed.data.choose_conflict.side_index,
      );
    }

    if (parsed.data.answers.length || parsed.data.reply_text?.trim()) {
      const result = applyReply({
        analysis,
        answers: parsed.data.answers,
        reply_text: parsed.data.reply_text,
      });
      return { ok: true, result };
    }

    return { ok: true, result: { analysis } };
  } catch (err) {
    return {
      ok: false,
      status: 500,
      error: err instanceof Error ? err.message : "Reply failed",
    };
  }
}
