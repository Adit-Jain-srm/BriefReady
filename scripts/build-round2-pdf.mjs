/**
 * Generate Round 2 submission PDF from docs/SUBMISSION_NARRATIVE.md + walkthrough.
 * Run: node scripts/build-round2-pdf.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import PDFDocument, { registerStdFonts } from "pdfkit";
import Helvetica from "pdfkit/standard-fonts/Helvetica";
import HelveticaBold from "pdfkit/standard-fonts/HelveticaBold";

registerStdFonts(Helvetica, HelveticaBold);

const root = resolve(process.cwd());
const narrative = readFileSync(
  resolve(root, "docs/SUBMISSION_NARRATIVE.md"),
  "utf8",
);
const walkthrough = readFileSync(
  resolve(root, "docs/JUDGE_WALKTHROUGH.md"),
  "utf8",
);

const outPath = resolve(root, "docs/BriefReady_aditjain2005_round2.pdf");

function stripMd(line) {
  return line
    .replace(/^#{1,6}\s+/, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^\s*[-*]\s+/, "• ")
    .replace(/^\s*\d+\.\s+/, (m) => m);
}

const doc = new PDFDocument({
  size: "A4",
  margins: { top: 54, right: 54, bottom: 54, left: 54 },
  info: {
    Title: "BriefReady — CodeCrafters Round 2",
    Author: "Adit Jain",
    Subject: "Submission narrative and judge walkthrough",
  },
});

const chunks = [];
doc.on("data", (c) => chunks.push(c));
const done = new Promise((resolvePromise, reject) => {
  doc.on("end", () => resolvePromise(Buffer.concat(chunks)));
  doc.on("error", reject);
});

doc.font("Helvetica-Bold").fontSize(18).text("BriefReady — Round 2");
doc.moveDown(0.4);
doc
  .font("Helvetica")
  .fontSize(10)
  .fillColor("#555555")
  .text("Azure proposes · Engine decides · User controls");
doc.fillColor("#141414").moveDown(1);

function writeSection(title, body) {
  doc.font("Helvetica-Bold").fontSize(13).text(title);
  doc.moveDown(0.35);
  for (const raw of body.split(/\r?\n/)) {
    const line = stripMd(raw.trimEnd());
    if (!line.trim()) {
      doc.moveDown(0.35);
      continue;
    }
    const isHeading = /^#{1,3}\s/.test(raw);
    if (isHeading) {
      doc.moveDown(0.2);
      doc.font("Helvetica-Bold").fontSize(11).text(stripMd(raw));
      doc.moveDown(0.2);
      continue;
    }
    doc.font("Helvetica").fontSize(10).text(line, { width: 480 });
  }
  doc.moveDown(0.8);
}

writeSection("Submission narrative", narrative);
writeSection("Judge walkthrough", walkthrough);

doc.end();
const buffer = await done;
writeFileSync(outPath, buffer);
console.log(`Wrote ${outPath} (${buffer.length} bytes)`);
