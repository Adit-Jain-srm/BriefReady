import { afterEach, describe, expect, it, vi } from "vitest";
import { analyzeRequest, applyReply, evidenceCorpus } from "@/core";
import {
  DRAFT_KEY_V1,
  DRAFT_KEY_V2,
  clearDraft,
  createEmptyDraft,
  loadDraft,
  migrateV1ToV2,
  parseDraftV2,
  saveDraft,
  setCeremonyRequest,
  takeCeremonyRequest,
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
  it("only starts a handoff when the complete request can be stored", () => {
    vi.stubGlobal("window", {});
    vi.stubGlobal("sessionStorage", memoryStorage());
    const request = "Please make a website with a booking form.";
    expect(setCeremonyRequest(request)).toBe(true);
    expect(takeCeremonyRequest()).toBe(request);
    expect(takeCeremonyRequest()).toBeNull();
    expect(setCeremonyRequest("a".repeat(20_001))).toBe(false);
    vi.stubGlobal("sessionStorage", {
      setItem() {
        throw new Error("Storage blocked");
      },
    });
    expect(setCeremonyRequest(request)).toBe(false);
  });

  it("restores inline replies from older drafts without invalidating the signature", () => {
    const request = "Build a marketing website with a contact form.";
    const { analysis } = applyReply({
      analysis: analyzeRequest(request),
      answers: [],
      reply_text: "The budget is $5000.",
    });
    const snapshot = {
      hash: "previous-signature",
      createdAt: "2026-12-01",
      claimKeys: [],
    };
    const draft = parseDraftV2({
      ...createEmptyDraft(),
      request,
      snapshot,
      result: {
        ...analysis,
        original_request: evidenceCorpus(analysis),
        reply_evidence: undefined,
      },
    });
    expect(draft?.result?.original_request).toBe(request);
    expect(draft?.result?.reply_evidence).toBe(analysis.reply_evidence);
    expect(draft?.snapshot).toEqual(snapshot);
  });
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
