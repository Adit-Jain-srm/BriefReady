import type { Worker } from "tesseract.js";
import type { ExtractedPage } from "@/core/evidence/sources";

const MAX_PIXELS = 12_000_000;

export async function imageCanvas(file: File) {
  const image = await createImageBitmap(file);
  try {
    if (image.width * image.height > 32_000_000)
      throw new Error("Image is too large. Use a smaller screenshot.");
    const canvas = document.createElement("canvas");
    const scale = Math.min(
      2,
      Math.sqrt(MAX_PIXELS / (image.width * image.height)),
      6000 / Math.max(image.width, image.height),
    );
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    image.close();
  }
}

// A worker is reused across scanned pages, then released with the import.
export function createReader(
  signal: AbortSignal,
  status: (value: string) => void,
) {
  let worker: Worker | undefined;
  let closed = false;
  let currentPage = 1;
  const close = () => {
    closed = true;
    void worker?.terminate();
    worker = undefined;
  };
  async function recognize(
    canvas: HTMLCanvasElement,
    page: number,
  ): Promise<ExtractedPage> {
    currentPage = page;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancel: () => void;
    const stopped = new Promise<never>((_, reject) => {
      cancel = () => reject(new DOMException("Cancelled", "AbortError"));
      signal.addEventListener("abort", cancel, { once: true });
      timer = setTimeout(
        () =>
          reject(
            new Error(
              "Text recognition timed out. Try a smaller or clearer image.",
            ),
          ),
        90_000,
      );
    });
    const run = async () => {
      signal.throwIfAborted();
      if (!worker) {
        status("Loading English OCR…");
        const { createWorker, OEM } = await import("tesseract.js");
        signal.throwIfAborted();
        if (closed) throw new DOMException("Cancelled", "AbortError");
        worker = await createWorker("eng", OEM.LSTM_ONLY, {
          workerPath: "/intake/worker.min.js",
          corePath: "/intake/tesseract-core-lstm.wasm.js",
          langPath: "/intake",
          workerBlobURL: false,
          logger: ({ status: step, progress }) => {
            if (step === "recognizing text")
              status(
                `Reading page ${currentPage} · ${Math.round(progress * 100)}%`,
              );
          },
          errorHandler: () => {
            /* createWorker rejects the current operation */
          },
        });
        if (closed || signal.aborted) {
          close();
          throw new DOMException("Cancelled", "AbortError");
        }
      }
      const { data } = await worker.recognize(canvas);
      return { page, text: data.text.trim(), confidence: data.confidence };
    };
    try {
      return await Promise.race([run(), stopped]);
    } finally {
      clearTimeout(timer);
      signal.removeEventListener("abort", cancel!);
      canvas.width = canvas.height = 0;
    }
  }
  return { recognize, close };
}
