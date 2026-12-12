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

  it("does not create an AudioContext while SFX is disabled", async () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockReturnValue({
        matches: false,
        media: "(prefers-reduced-motion: reduce)",
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }),
    );
    const AudioContextConstructor = vi.fn();
    vi.stubGlobal("AudioContext", AudioContextConstructor);

    const {
      sfxAnalyseError,
      sfxConfirm,
      sfxConflict,
    } = await import("@/lib/sfx");

    sfxAnalyseError();
    sfxConfirm();
    sfxConflict();

    expect(AudioContextConstructor).not.toHaveBeenCalled();
  });
  it("notifies subscribers when the local preference changes", async () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockReturnValue({
        matches: false,
        media: "(prefers-reduced-motion: reduce)",
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }),
    );
    const { isSfxEnabled, setSfxEnabled, subscribeSfxEnabled } =
      await import("@/lib/sfx");
    const listener = vi.fn();
    const unsubscribe = subscribeSfxEnabled(listener);

    setSfxEnabled(true);
    expect(isSfxEnabled()).toBe(true);
    expect(listener).toHaveBeenCalledOnce();

    unsubscribe();
    setSfxEnabled(false);
    expect(listener).toHaveBeenCalledOnce();
  });
});
