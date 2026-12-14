// Serve pinned workers and OCR data from this origin. No CDN or file uploads.
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { basename } from "node:path";

const directory = new URL("../public/intake/", import.meta.url);
await mkdir(directory, { recursive: true });
await copyFile(
  new URL("../docs/demo/briefready-sources.zip", import.meta.url),
  new URL("briefready-sources.zip", directory),
);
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

// Keep a single copy in Git. The web player needs WebVTT cues.
const film = new URL("../public/film/", import.meta.url);
const pitch = new URL("../docs/BriefReady_Pitch.srt", import.meta.url);
await mkdir(film, { recursive: true });
const captions = await readFile(pitch, "utf8");
await Promise.all([
  copyFile(
    new URL("BriefReady_Pitch.mp4", pitch),
    new URL("briefready.mp4", film),
  ),
  copyFile(new URL("BriefReady_Pitch.jpg", pitch), new URL("poster.jpg", film)),
  writeFile(
    new URL("english.vtt", film),
    "WEBVTT\n\n" + captions.replace(/(\d\d:\d\d:\d\d),(\d{3})/g, "$1.$2"),
  ),
]);
