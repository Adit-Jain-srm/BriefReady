// Render the current narrative without overwriting the historical submissions.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import PDFDocument, { registerStdFonts } from "pdfkit";
import Helvetica from "pdfkit/standard-fonts/Helvetica";
import HelveticaBold from "pdfkit/standard-fonts/HelveticaBold";

registerStdFonts(Helvetica, HelveticaBold);

const folder = new URL("../docs/", import.meta.url);
const source = readFileSync(new URL("SUBMISSION_NARRATIVE.md", folder), "utf8")
  .replaceAll("\r\n", "\n")
  .trim();
const [intro, ...pages] = source.split(/^## /m);
const [title, byline, navigation] = intro.trim().split("\n\n");
const links = [...navigation.matchAll(/\[([^\]]+)\]\((https:\/\/[^)]+)\)/g)];
if (links.length !== 3 || !pages.length) throw Error("Check narrative headings and links.");

const regular = "Helvetica";
const bold = "Helvetica-Bold";
const ink = "#17251e";
const green = "#205b43";
const muted = "#4d5a52";
const line = "#d4d8ce";
const paper = "#f8f6ef";
const doc = new PDFDocument({
  size: "A4",
  margin: 0,
  autoFirstPage: false,
  info: { Title: title.slice(2), Author: byline.split(" · ")[0], Subject: byline },
});
const chunks = [];
doc.on("data", (chunk) => chunks.push(chunk));
const finished = new Promise((resolve, reject) => {
  doc.on("end", () => resolve(Buffer.concat(chunks)));
  doc.on("error", reject);
});

const x = 42;
const width = 595.28 - 2 * x;
const text = (value, left, top, size, font, color, options = {}) => {
  doc.font(font).fontSize(size).fillColor(color).text(value, left, top, {
    width: width - (left - x),
    ...options,
  });
  return doc.y;
};

function rule(y) {
  doc.moveTo(x, y).lineTo(x + width, y).lineWidth(0.7).stroke(line);
}

function frame(index) {
  doc.addPage();
  doc.rect(0, 0, doc.page.width, 6).fill(green);
  text(title.slice(2), x, 30, 14, bold, green);
  text(byline, x, 33, 9.5, regular, muted, { align: "right" });
  rule(58);
  rule(779);
  links.forEach(([, label, href], i) => {
    text(label, x + i * 92, 796, 10, bold, green, { link: href, underline: true });
  });
  text(`0${index + 1}    /    0${pages.length}`, x, 796, 10, bold, muted, { align: "right" });
}

// The narrative uses a three-column decision table. Measure each cell so
// wrapping in one column moves the complete row down together.
function table(block, top) {
  const widths = [110, 211, width - 321];
  const rows = block.split("\n").filter((_, i) => i !== 1);
  let y = top;
  for (const [i, row] of rows.entries()) {
    const cells = row.split("|").slice(1, -1).map((s) => s.trim());
    if (cells.length !== widths.length) throw Error("Expected three columns.");
    const options = (col) => ({ width: widths[col] - 20, lineGap: 2 });
    const font = (col) => (i === 0 || col === 0 ? bold : regular);
    const height = 16 + Math.max(...cells.map((cell, col) =>
      doc.font(font(col)).fontSize(10.5).heightOfString(cell, options(col)),
    ));
    doc.rect(x, y, width, height).fill(i === 0 ? green : i % 2 ? paper : "#ffffff");
    let left = x;
    cells.forEach((cell, col) => {
      text(cell, left + 10, y + 8, 10.5, font(col), i ? ink : "#ffffff", options(col));
      left += widths[col];
    });
    y += height;
    rule(y);
  }
  return y + 6;
}

for (const [i, page] of pages.entries()) {
  frame(i);
  const [heading, ...blocks] = page.trim().split("\n\n");
  doc.outline.addItem(heading);
  let y = text(heading, x, 83, 26, bold, ink) + 16;
  for (const block of blocks) {
    const image = block.match(/^!\[(.+)\]\((.+)\)$/);
    if (image) {
      const file = doc.openImage(fileURLToPath(new URL(image[2], folder)));
      const height = (file.height * width) / file.width;
      doc.image(file, x, y + 4, { width });
      doc.rect(x, y + 4, width, height).stroke(line);
      y = text(image[1], x, y + height + 14, 10, regular, muted, { lineGap: 2 }) + 8;
    } else if (block.startsWith("### ")) {
      y = text(block.slice(4), x, y + 10, 15, bold, green) + 6;
    } else if (block.startsWith("|")) {
      y = table(block, y + 5);
    } else {
      if (/^(#|!|[-*] )|\]\(/m.test(block)) throw Error("Unsupported Markdown in narrative.");
      y = text(block, x, y, 11.5, regular, ink, { lineGap: 3.2 }) + 10;
    }
  }
  if (y > 772) throw Error(`Shorten page ${i + 1} to fit the footer (${Math.ceil(y)}pt).`);
}

doc.end();
const output = new URL("BriefReady_aditjain2005_Implementation.pdf", folder);
writeFileSync(output, await finished);
console.log(`Wrote ${pages.length} pages to ${fileURLToPath(output)}`);
