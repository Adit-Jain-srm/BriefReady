/* @vitest-environment jsdom */

import { afterEach, expect, it, vi } from "vitest";
import { copyText } from "@/lib/clipboard";

afterEach(() => {
  Reflect.deleteProperty(document, "execCommand");
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

it("removes temporary text and restores focus when the fallback copy command fails", async () => {
  vi.stubGlobal("navigator", {});
  const trigger = document.createElement("button");
  document.body.appendChild(trigger);
  trigger.focus();
  document.execCommand = vi.fn(() => {
    throw new Error("Clipboard access blocked");
  });
  expect(await copyText("Private client draft")).toBe(false);
  expect(document.execCommand).toHaveBeenCalledWith("copy");
  expect(document.querySelector("textarea")).toBeNull();
  expect(document.activeElement).toBe(trigger);
});
