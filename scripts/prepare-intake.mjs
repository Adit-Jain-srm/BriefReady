// Serve pinned workers and OCR data from this origin. No CDN or file uploads.
import { copyFile, mkdir } from "node:fs/promises";
import { basename } from "node:path";

const directory = new URL("../public/intake/", import.meta.url);
await mkdir(directory, { recursive: true });
for (const asset of [
  "pdfjs-dist/build/pdf.worker.min.mjs",
  "tesseract.js/dist/worker.min.js",
  "tesseract.js-core/tesseract-core-lstm.wasm.js",
  "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
]) {
  await copyFile(
    new URL("../node_modules/" + asset, import.meta.url),
    new URL(basename(asset), directory),
  );
}
