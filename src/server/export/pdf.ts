import PDFDocument, { registerStdFonts } from "pdfkit";
import Helvetica from "pdfkit/standard-fonts/Helvetica";
import HelveticaBold from "pdfkit/standard-fonts/HelveticaBold";
import HelveticaOblique from "pdfkit/standard-fonts/HelveticaOblique";
import type { ExportDocument } from "@/core/export/document";

registerStdFonts(Helvetica, HelveticaBold, HelveticaOblique);

export function renderPdf(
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
