import { z } from "zod";
import { commercialAppendix } from "@/core/commercial/summary";
import { evidenceAppendix } from "@/core/evidence/citations";
import {
  analysisResultSchema,
  briefToPlainText,
  buildExportDocument,
  buildAcceptanceCriteria,
  buildWorkPack,
  canonicalizeConfirmedScope,
  hashCanonical,
  type AcceptanceCriterion,
  type WorkPack,
} from "@/core";
import { sanitizeClientAnalysis } from "@/server/security/sanitize-analysis";

const acceptanceCriterionSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  description: z.string(),
  status: z.enum(["proposed", "confirmed", "rejected"]),
  requirement_ids: z.array(z.string()),
  evidence_quotes: z.array(z.string()),
});

const workPackSchema = z.object({
  tasks: z.array(
    z.object({
      id: z.string().min(1),
      title: z.string(),
      requirement_ids: z.array(z.string()),
      evidence_quotes: z.array(z.string()),
    }),
  ),
});

const exportInputSchema = z.object({
  format: z.enum(["txt", "docx", "pdf"]),
  analysis: analysisResultSchema,
  snapshotHash: z.string().min(1).optional(),
  acceptance: z.array(acceptanceCriterionSchema).optional(),
  workPack: workPackSchema.optional(),
});

const CONTENT_TYPES = {
  txt: "text/plain; charset=utf-8",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pdf: "application/pdf",
} as const;

export type ExportUseCaseResult =
  | {
      ok: true;
      data: Uint8Array;
      contentType: (typeof CONTENT_TYPES)[keyof typeof CONTENT_TYPES];
      filename: string;
      fingerprint: string;
    }
  | { ok: false; status: number; error: string };

function appendPlanningText(
  base: string,
  acceptance?: AcceptanceCriterion[],
  workPack?: WorkPack,
): string {
  const sections = [base.trimEnd()];

  if (acceptance) {
    sections.push(
      [
        "Acceptance criteria",
        ...(acceptance.length
          ? acceptance.map(
              (criterion) => `- [${criterion.status}] ${criterion.description}`,
            )
          : ["No acceptance criteria."]),
      ].join("\n"),
    );
  }

  if (workPack) {
    sections.push(
      [
        "Work pack",
        ...(workPack.tasks.length
          ? workPack.tasks.map((task, index) => `${index + 1}. ${task.title}`)
          : ["No work tasks."]),
      ].join("\n"),
    );
  }

  return sections.join("\n\n");
}

/**
 * Server-side firewall: never trust client-supplied acceptance/work-pack text.
 * Only Confirmed criteria/tasks grounded in the Confirmed ledger may export.
 */
function filterExportExtras(
  analysis: z.infer<typeof analysisResultSchema>,
  acceptance?: AcceptanceCriterion[],
  workPack?: WorkPack,
): { acceptance?: AcceptanceCriterion[]; workPack?: WorkPack } {
  // The client selects rows. Render their wording from the current ledger.
  const selectionKey = (row: {
    requirement_ids: string[];
    evidence_quotes: string[];
  }) => JSON.stringify([row.requirement_ids, row.evidence_quotes]);
  const selectedCriteria = new Set(
    (acceptance ?? [])
      .filter((row) => row.status === "confirmed")
      .map(selectionKey),
  );
  const safeAcceptance = buildAcceptanceCriteria(analysis)
    .filter((row) => selectedCriteria.has(selectionKey(row)))
    .map((row) => ({ ...row, status: "confirmed" as const }));
  const selectedTasks = new Set(workPack?.tasks.map(selectionKey));
  const safeTasks = buildWorkPack(analysis).tasks.filter((row) =>
    selectedTasks.has(selectionKey(row)),
  );

  return {
    acceptance: safeAcceptance.length > 0 ? safeAcceptance : undefined,
    workPack:
      workPack && safeTasks.length > 0 ? { tasks: safeTasks } : undefined,
  };
}

export async function runExport(body: unknown): Promise<ExportUseCaseResult> {
  const parsed = exportInputSchema.safeParse(body);
  if (!parsed.success) {
    return {
      ok: false,
      status: 400,
      error: parsed.error.issues[0]?.message ?? "Invalid export payload",
    };
  }

  const analysis = sanitizeClientAnalysis(parsed.data.analysis);
  const { format } = parsed.data;
  const { acceptance, workPack } = filterExportExtras(
    analysis,
    parsed.data.acceptance,
    parsed.data.workPack,
  );
  const canonical = canonicalizeConfirmedScope(analysis);
  const expectedHash = hashCanonical(canonical);
  if (
    parsed.data.snapshotHash != null &&
    parsed.data.snapshotHash !== expectedHash
  ) {
    return {
      ok: false,
      status: 400,
      error:
        "Snapshot fingerprint does not match current Confirmed scope. Re-sign in Protect.",
    };
  }
  const fingerprint = parsed.data.snapshotHash ?? null;

  try {
    if (format === "txt") {
      const plainText = appendPlanningText(
        briefToPlainText(analysis.original_request, analysis.brief),
        acceptance,
        workPack,
      );
      const appendix =
        commercialAppendix(analysis.commercial) + evidenceAppendix(analysis);
      const fingerprintLine = fingerprint
        ? `\n\nScope fingerprint: ${fingerprint}\n`
        : "\n";
      return {
        ok: true,
        data: new TextEncoder().encode(
          `${plainText}${appendix}${fingerprintLine}`,
        ),
        contentType: CONTENT_TYPES.txt,
        filename: "briefready-brief.txt",
        fingerprint: fingerprint ?? "",
      };
    }

    const document = buildExportDocument(analysis, {
      snapshotHash: fingerprint ?? undefined,
      acceptance,
      workPack,
    });
    const encode =
      format === "docx"
        ? (await import("@/server/export/docx")).renderDocx
        : (await import("@/server/export/pdf")).renderPdf;
    const data = new Uint8Array(
      await encode(document, fingerprint ?? "unsigned"),
    );

    return {
      ok: true,
      data,
      contentType: CONTENT_TYPES[format],
      filename: `briefready-brief.${format}`,
      fingerprint: fingerprint ?? "",
    };
  } catch (error) {
    return {
      ok: false,
      status: 500,
      error: error instanceof Error ? error.message : "Export failed",
    };
  }
}
