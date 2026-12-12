import { describe, expect, it } from "vitest";
import { analyzeRequest } from "@/core";
import { buildWorkPack } from "@/core/work-pack/build";
import { runCompare } from "@/server/usecases/compare";
import { runReply } from "@/server/usecases/reply";
import { workspaceStageOrder } from "@/lib/stages";
import {
  initialState,
  isAnalysisStale,
  reducer,
  parseStageParam,
} from "@/components/workspace/workspace-state";

describe("F1 workflow contracts", () => {
  it("reseeds the comparison when the request changes unless the baseline was customised", () => {
    const result = analyzeRequest(
      "Build a marketing website with a contact form.",
    );
    const replacement = analyzeRequest(
      "Build a mobile app for customer feedback.",
    );
    const state = reducer(initialState(), { type: "SET_RESULT", result });
    expect(state.protectBaseline).toBe(result.original_request);
    const action = { type: "SET_RESULT", result: replacement } as const;
    expect(reducer(state, action).protectBaseline).toBe(
      replacement.original_request,
    );
    const manual = { ...state, protectBaseline: "Custom revision A" };
    expect(reducer(manual, action).protectBaseline).toBe(
      manual.protectBaseline,
    );
  });

  it("does not apply checked items to a new scope that reuses requirement IDs", () => {
    const result = analyzeRequest("We need a website with a contact form.");
    const replacement = analyzeRequest(
      "We need a mobile app with a dashboard.",
    );
    const id = result.checklist[0].id;
    expect(replacement.checklist.some((item) => item.id === id)).toBe(true);
    const state = { ...initialState(), result, checklistDone: { [id]: true } };
    const next = reducer(state, { type: "SET_RESULT", result: replacement });
    expect(next.checklistDone).toEqual({});
  });

  it("ignores delayed scope artifacts after an edit or a clear", () => {
    const request = "Build a marketing website with a contact form.";
    const result = analyzeRequest(request);
    const state = { ...initialState(), request, result };
    const workPack = buildWorkPack(result);
    const snapshot = { hash: "signed", createdAt: "2026-12-01", claimKeys: [] };
    for (const next of [
      reducer(state, {
        type: "SET_REQUEST",
        request: request + " Add a shop.",
      }),
      reducer(state, { type: "CLEAR" }),
    ]) {
      expect(
        reducer(next, { type: "SET_WORK_PACK", workPack, source: result }),
      ).toBe(next);
      expect(
        reducer(next, { type: "SET_SNAPSHOT", snapshot, source: result }),
      ).toBe(next);
      expect(
        reducer(next, {
          type: "SET_ACCEPTANCE",
          acceptance: [],
          source: result,
        }),
      ).toBe(next);
    }
  });

  it("preserves signed scope across whitespace edits and invalidates it on a content change", () => {
    const request = "Build a portfolio website with a contact form.";
    const result = analyzeRequest(request);
    const snapshot = { hash: "signed", createdAt: "2026-12-01", claimKeys: [] };
    const state = { ...initialState(), request, result, snapshot };
    const unchanged = reducer(state, {
      type: "SET_REQUEST",
      request: `  ${request}\n`,
    });
    expect(isAnalysisStale(unchanged)).toBe(false);
    expect(unchanged.snapshot).toEqual(snapshot);
    const changed = reducer(state, {
      type: "SET_REQUEST",
      request: request + " Include a blog.",
    });
    expect(isAnalysisStale(changed)).toBe(true);
    expect(changed.snapshot).toBeNull();
  });
  it("canonical stage order is Analyse → Resolve → Brief → Protect", () => {
    expect(workspaceStageOrder()).toEqual([
      "analyse",
      "resolve",
      "brief",
      "protect",
    ]);
  });

  it("parses stage query params with analyse default", () => {
    expect(parseStageParam("protect")).toBe("protect");
    expect(parseStageParam("nope")).toBe("analyse");
    expect(parseStageParam(null)).toBe("analyse");
  });

  it("empty workspace state clears stream preview fields", () => {
    const state = {
      ...initialState(),
      streamStage: {
        id: "rules",
        label: "Building…",
        index: 2,
        total: 7,
      },
      streamPartial: null,
    };
    expect(state.streamStage?.id).toBe("rules");
    const cleared = initialState();
    expect(cleared.streamStage).toBeNull();
    expect(cleared.streamPartial).toBeNull();
    expect(cleared.loading).toBe(false);
  });

  it("analyze → reply → compare happy path", async () => {
    process.env.BRIEFREADY_FORCE_RULES = "1";
    const analysis = analyzeRequest(
      "Build a marketing website with a contact form by March 1 for about $5,000.",
    );
    expect(analysis.readiness).toBeTruthy();
    expect(analysis.requirements.length).toBeGreaterThan(0);

    const q = analysis.questions[0];
    if (q) {
      const replied = await runReply({
        analysis,
        answers: [
          {
            question_id: q.id,
            answer_text:
              "Timeline is March 1 2026. Budget is five thousand US dollars.",
          },
        ],
      });
      expect(replied.ok).toBe(true);
    }

    const compared = await runCompare({
      baseline: "Build a marketing website with a contact form.",
      revised:
        "Build a marketing website with a contact form and a client dashboard.",
    });
    expect(compared.ok).toBe(true);
    if (!compared.ok) return;
    expect(compared.impact).toBeTruthy();
    expect(["low", "medium", "high"]).toContain(compared.impact.severity);
  });
});
