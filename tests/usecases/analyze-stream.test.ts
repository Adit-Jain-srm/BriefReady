import { describe, expect, it } from "vitest";
import { runAnalyzeStream } from "@/server/usecases/analyze-stream";

describe("runAnalyzeStream", () => {
  it("emits stage → rules partial → result for a short request", async () => {
    const events = [];
    for await (const event of runAnalyzeStream({
      request:
        "Build a marketing site for Acme. Budget is $5,000. Deadline is March 1. Need contact form and blog.",
    })) {
      events.push(event);
    }

    expect(events[0]?.event).toBe("stage");
    const stages = events.filter((e) => e.event === "stage");
    expect(stages.length).toBeGreaterThanOrEqual(3);

    const partials = events.filter((e) => e.event === "partial");
    expect(partials.length).toBeGreaterThanOrEqual(1);
    const firstPartial = partials[0];
    expect(firstPartial?.event).toBe("partial");
    if (firstPartial?.event === "partial") {
      expect(firstPartial.data.mode).toBe("rules-preview");
      expect(firstPartial.data.requirements.length).toBeGreaterThan(0);
    }

    const result = events.find((e) => e.event === "result");
    expect(result?.event).toBe("result");
    if (result?.event === "result") {
      expect(result.data.original_request).toContain("Acme");
      expect(result.data.requirements.length).toBeGreaterThan(0);
    }
  });

  it("emits error for invalid body", async () => {
    const events = [];
    for await (const event of runAnalyzeStream({ request: "" })) {
      events.push(event);
    }
    expect(events.some((e) => e.event === "error")).toBe(true);
  });

  it("happy-path stream always ends with a validated result event", async () => {
    process.env.BRIEFREADY_FORCE_RULES = "1";
    const events = [];
    for await (const event of runAnalyzeStream({
      request:
        "Need a portfolio site with case studies, contact form, and a March deadline for Acme.",
    })) {
      events.push(event);
    }
    const terminal = events[events.length - 1];
    expect(terminal?.event).toBe("result");
    expect(events.some((e) => e.event === "partial")).toBe(true);
    expect(events.some((e) => e.event === "error")).toBe(false);
  });

  it("emits every stage index even when LLM is skipped", async () => {
    process.env.BRIEFREADY_FORCE_RULES = "1";
    const stages = [];
    for await (const event of runAnalyzeStream({
      request:
        "Build a contact form site with blog posts and a fixed March deadline.",
    })) {
      if (event.event === "stage") stages.push(event.data.index);
    }
    expect(stages).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it("stops early when abort signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    const events = [];
    for await (const event of runAnalyzeStream(
      {
        request:
          "Build a contact form site with blog posts and a fixed March deadline.",
      },
      { signal: controller.signal },
    )) {
      events.push(event);
    }
    expect(events.some((e) => e.event === "error")).toBe(true);
    const err = events.find((e) => e.event === "error");
    expect(err?.event === "error" && err.data.status).toBe(499);
  });
});
