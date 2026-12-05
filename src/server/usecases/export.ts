import { Document, HeadingLevel, Packer, Paragraph, TextRun } from "docx";
import PDFDocument, { registerStdFonts } from "pdfkit";
import Helvetica from "pdfkit/standard-fonts/Helvetica";
import HelveticaBold from "pdfkit/standard-fonts/HelveticaBold";
import HelveticaOblique from "pdfkit/standard-fonts/HelveticaOblique";
import { z } from "zod";
import {
  analysisResultSchema,
  briefToPlainText,
  buildExportDocument,
  canonicalizeConfirmedScope,
  hashCanonical,
  type AcceptanceCriterion,
  type ExportDocument,
  type WorkPack,
} from "@/core";

registerStdFonts(Helvetica, HelveticaBold, HelveticaOblique);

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
              (criterion) =>
                `- [${criterion.status}] ${criterion.description}`,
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
          ? workPack.tasks.map(
              (task, index) => `${index + 1}. ${task.title}`,
            )
          : ["No work tasks."]),
      ].join("\n"),
    );
  }

  return sections.join("\n\n");
}

function renderDocx(document: ExportDocument, fingerprint: string) {
  const children: Paragraph[] = [
    new Paragraph({
      text: document.title,
      heading: HeadingLevel.TITLE,
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: `Readiness: ${document.metadata.readiness_score} · ${document.metadata.readiness_band}`,
          italics: true,
        }),
      ],
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: `Fingerprint: ${fingerprint}`,
          font: "Courier New",
          size: 18,
        }),
      ],
    }),
  ];

  for (const section of document.children) {
    children.push(
      new Paragraph({
        text: section.heading,
        heading: HeadingLevel.HEADING_1,
      }),
    );

    for (const block of section.children) {
      if (block.type === "paragraph") {
        children.push(new Paragraph({ text: block.text }));
        continue;
      }

      block.items.forEach((item, index) => {
        const prefix = block.ordered ? `${index + 1}. ` : "• ";
        const status = item.status ? ` [${item.status}]` : "";
        children.push(
          new Paragraph({
            children: [
              new TextRun({
                text: `${prefix}${item.text}${status}`,
              }),
            ],
          }),
        );
        for (const quote of item.evidence_quotes) {
          children.push(
            new Paragraph({
              children: [
                new TextRun({
                  text: `Evidence: “${quote}”`,
                  italics: true,
                  color: "666666",
                }),
              ],
              indent: { left: 360 },
            }),
          );
        }
      });
    }
  }

  return Packer.toBuffer(
    new Document({
      creator: "BriefReady",
      title: document.title,
      description: "Evidence-backed project brief",
      sections: [{ children }],
    }),
  );
}

function renderPdf(
  document: ExportDocument,
  fingerprint: string,
): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const pdf = new PDFDocument({
      size: "A4",
      margins: { top: 54, right: 54, bottom: 54, left: 54 },
      info: {
        Title: document.title,
        Author: "BriefReady",
        Subject: `Scope fingerprint ${fingerprint}`,
      },
    });
    const chunks: Buffer[] = [];

    pdf.on("data", (chunk: Buffer) => chunks.push(chunk));
    pdf.on("error", reject);
    pdf.on("end", () => {
      resolve(new Uint8Array(Buffer.concat(chunks)));
    });

    pdf.font("Helvetica-Bold").fontSize(22).text(document.title);
    pdf.moveDown(0.5);
    pdf
      .font("Helvetica")
      .fontSize(9)
      .fillColor("#555555")
      .text(
        `Readiness: ${document.metadata.readiness_score} · ${document.metadata.readiness_band}`,
      );
    if (fingerprint && fingerprint !== "unsigned") {
      pdf.text(`Fingerprint: ${fingerprint}`);
    }
    pdf.fillColor("#141414").moveDown(1.2);

    for (const section of document.children) {
      pdf.font("Helvetica-Bold").fontSize(14).text(section.heading);
      pdf.moveDown(0.35);

      for (const block of section.children) {
        if (block.type === "paragraph") {
          pdf.font("Helvetica").fontSize(10).text(block.text);
          pdf.moveDown(0.55);
          continue;
        }

        block.items.forEach((item, index) => {
          const prefix = block.ordered ? `${index + 1}.` : "•";
          const status = item.status ? ` [${item.status}]` : "";
          pdf
            .font("Helvetica")
            .fontSize(10)
            .text(`${prefix} ${item.text}${status}`, { indent: 8 });
          for (const quote of item.evidence_quotes) {
            pdf
              .font("Helvetica-Oblique")
              .fontSize(8)
              .fillColor("#666666")
              .text(`Evidence: “${quote}”`, { indent: 22 });
            pdf.fillColor("#141414");
          }
          pdf.moveDown(0.3);
        });
      }
      pdf.moveDown(0.7);
    }

    pdf.end();
  });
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
  const confirmed = new Map(
    analysis.requirements
      .filter(
        (requirement) =>
          requirement.status === "confirmed" &&
          requirement.polarity === "include",
      )
      .map((requirement) => [requirement.id, requirement]),
  );

  const grounded = (requirementIds: string[], quotes: string[]): boolean => {
    if (requirementIds.length === 0) return false;
    if (!requirementIds.every((id) => confirmed.has(id))) return false;
    const allowed = new Set(
      requirementIds.flatMap((id) => {
        const quote = confirmed.get(id)?.source_quote?.trim() ?? "";
        return quote ? [quote] : [];
      }),
    );
    if (quotes.length === 0) return false;
    return quotes.every((quote) => allowed.has(quote.trim()));
  };

  const safeAcceptance = (acceptance ?? []).filter(
    (criterion) =>
      criterion.status === "confirmed" &&
      grounded(criterion.requirement_ids, criterion.evidence_quotes),
  );

  const safeTasks = (workPack?.tasks ?? []).filter((task) =>
    grounded(task.requirement_ids, task.evidence_quotes),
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

  const { analysis, format } = parsed.data;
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
      const fingerprintLine = fingerprint
        ? `\n\nScope fingerprint: ${fingerprint}\n`
        : "\n";
      return {
        ok: true,
        data: new TextEncoder().encode(`${plainText}${fingerprintLine}`),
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
    const data =
      format === "docx"
        ? new Uint8Array(
            await renderDocx(document, fingerprint ?? "unsigned"),
          )
        : await renderPdf(document, fingerprint ?? "unsigned");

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
