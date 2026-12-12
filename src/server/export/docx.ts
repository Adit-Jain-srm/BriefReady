import { Document, HeadingLevel, Packer, Paragraph, TextRun } from "docx";
import type { ExportDocument } from "@/core/export/document";

export function renderDocx(document: ExportDocument, fingerprint: string) {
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
