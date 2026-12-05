import { z } from "zod";
import {
  analysisResultSchema,
  buildAcceptanceCriteria,
  type AcceptanceCriterion,
} from "@/core";

const acceptanceInputSchema = z.object({
  analysis: analysisResultSchema,
  action: z.enum(["build", "confirm", "reject"]).default("build"),
  ids: z.array(z.string().min(1)).max(200).optional(),
});

export type AcceptanceUseCaseResult =
  | { ok: true; criteria: AcceptanceCriterion[] }
  | { ok: false; status: number; error: string };

export function runAcceptance(body: unknown): AcceptanceUseCaseResult {
  const parsed = acceptanceInputSchema.safeParse(body);
  if (!parsed.success) {
    return {
      ok: false,
      status: 400,
      error: parsed.error.issues[0]?.message ?? "Invalid acceptance payload",
    };
  }

  const criteria = buildAcceptanceCriteria(parsed.data.analysis);
  if (parsed.data.action === "build") {
    return { ok: true, criteria };
  }

  const selectedIds = new Set(
    parsed.data.ids ?? criteria.map((criterion) => criterion.id),
  );
  const status =
    parsed.data.action === "confirm" ? ("confirmed" as const) : ("rejected" as const);

  return {
    ok: true,
    criteria: criteria.map((criterion) =>
      selectedIds.has(criterion.id) ? { ...criterion, status } : criterion,
    ),
  };
}
