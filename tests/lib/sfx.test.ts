/* @vitest-environment jsdom */

import { afterEach, describe, expect, it, vi } from "vitest";

describe("SFX preferences", () => {
  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("keeps SFX disabled when reduced motion is preferred", async () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockReturnValue({
        matches: true,
        media: "(prefers-reduced-motion: reduce)",
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }),
    );

    const { isSfxEnabled, setSfxEnabled } = await import("@/lib/sfx");

    setSfxEnabled(true);

    expect(localStorage.getItem("briefready:sfx:v1")).toBe("1");
    expect(isSfxEnabled()).toBe(false);
  });
});
