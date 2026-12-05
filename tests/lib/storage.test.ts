import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DRAFT_KEY_V1,
  DRAFT_KEY_V2,
  clearDraft,
  createEmptyDraft,
  loadDraft,
  migrateV1ToV2,
  parseDraftV2,
  saveDraft,
} from "@/lib/storage";

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
    clear: () => map.clear(),
    get length() {
      return map.size;
    },
    key: (i: number) => [...map.keys()][i] ?? null,
  };
}

describe("draft v2 storage", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("parseDraftV2 rejects corrupt payloads", () => {
    expect(parseDraftV2({ version: 2, request: 1 })).toBeNull();
    expect(parseDraftV2({ version: 1, request: "x" })).toBeNull();
    expect(parseDraftV2(null)).toBeNull();
    expect(
      parseDraftV2({
        ...createEmptyDraft(),
        workPack: {},
      }),
    ).toBeNull();
  });

  it("migrateV1ToV2 maps request and drops invalid result", () => {
    const ok = migrateV1ToV2({
      request: "Build a marketing site with pricing",
      result: null,
      updatedAt: "2026-01-01T00:00:00.000Z",
    });
    expect(ok?.version).toBe(2);
    expect(ok?.request).toContain("marketing");
    expect(ok?.stage).toBe("analyse");
    expect(ok?.result).toBeNull();

    expect(
      migrateV1ToV2({
        request: "enough characters here",
        result: { broken: true },
      }),
    ).toBeNull();
  });

  it("loadDraft migrates v1 to v2 and removes v1 key", () => {
    const store = memoryStorage();
    vi.stubGlobal("window", { localStorage: store });
    vi.stubGlobal("localStorage", store);

    store.setItem(
      DRAFT_KEY_V1,
      JSON.stringify({
        request: "Please build a portfolio website for a designer",
        result: null,
        updatedAt: "2026-01-01T00:00:00.000Z",
      }),
    );

    const draft = loadDraft();
    expect(draft?.version).toBe(2);
    expect(draft?.request).toContain("portfolio");
    expect(store.getItem(DRAFT_KEY_V2)).toBeTruthy();
    expect(store.getItem(DRAFT_KEY_V1)).toBeNull();
  });

  it("loadDraft returns null on corrupt JSON", () => {
    const store = memoryStorage();
    vi.stubGlobal("window", { localStorage: store });
    vi.stubGlobal("localStorage", store);
    store.setItem(DRAFT_KEY_V2, "{not-json");
    expect(loadDraft()).toBeNull();
  });

  it("saveDraft and clearDraft round-trip", () => {
    const store = memoryStorage();
    vi.stubGlobal("window", { localStorage: store });
    vi.stubGlobal("localStorage", store);

    const draft = createEmptyDraft();
    draft.request = "A short enough client request text";
    expect(saveDraft(draft).ok).toBe(true);
    expect(loadDraft()?.request).toContain("client request");
    clearDraft();
    expect(loadDraft()).toBeNull();
  });
});
