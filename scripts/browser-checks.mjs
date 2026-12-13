import { spawn } from "node:child_process";
import { chromium } from "playwright-core";
import { unzipSync } from "fflate";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

export const host = "http://127.0.0.1:4193";
export async function runChecks(exercise, live = false, hostname = "127.0.0.1") {
  const server = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "--hostname",
      hostname,
      "--port",
      "4193",
    ],
    {
      env: { ...process.env, BRIEFREADY_FORCE_RULES: live ? "0" : "1" },
      windowsHide: true,
      stdio: ["ignore", "pipe", "inherit"],
    },
  );
  let browser;
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error("Local production server failed to start")),
        30000,
      );
      server.stdout.on("data", (chunk) => {
        if (/Ready/i.test(String(chunk))) {
          clearTimeout(timer);
          resolve();
        }
      });
      server.once("exit", () => {
        clearTimeout(timer);
        reject(
          new Error("Server exited before ready. Check build and port 4193."),
        );
      });
    });
    browser = await chromium.launch(
      process.env.CHROME_PATH
        ? { executablePath: process.env.CHROME_PATH }
        : { channel: "chrome" },
    );
    for (const mobile of live ? [false] : [false, true])
      await exercise(browser, mobile);
  } finally {
    server.kill();
    await browser?.close();
  }
}

export async function readExport(format, buffer) {
  if (format === "TXT") return buffer.toString();
  if (format === "DOCX")
    return Buffer.from(unzipSync(buffer)["word/document.xml"])
      .toString()
      .replace(/<[^>]+>/g, "");
  const task = getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
    verbosity: 0,
  });
  try {
    const pdf = await task.promise;
    const lines = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      lines.push(...content.items.map((item) => item.str));
    }
    return lines.join(" ");
  } finally {
    await task.destroy();
  }
}
