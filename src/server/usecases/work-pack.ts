import { z } from "zod";
import {
  analysisResultSchema,
  buildWorkPack,
  type WorkPack,
} from "@/core";
import { sanitizeClientAnalysis } from "@/server/security/sanitize-analysis";

const workPackInputSchema = z.object({
  analysis: analysisResultSchema,
});

export type WorkPackUseCaseResult =
  | { ok: true; workPack: WorkPack }
  | { ok: false; status: number; error: string };

export function runWorkPack(body: unknown): WorkPackUseCaseResult {
  const parsed = workPackInputSchema.safeParse(body);
  if (!parsed.success) {
    return {
      ok: false,
      status: 400,
      error: parsed.error.issues[0]?.message ?? "Invalid work-pack payload",
    };
  }

  return {
    ok: true,
    workPack: buildWorkPack(sanitizeClientAnalysis(parsed.data.analysis)),
  };
}
