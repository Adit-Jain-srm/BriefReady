import { describe, expect, it } from "vitest";
import { replayReplies } from "@/core/reply/apply";
import { analyzeRequest } from "@/core/pipeline/analyze";
import { analysisResultSchema } from "@/core/domain/schemas";
import { assembleEvidence } from "@/core/evidence/sources";
import { buildWorkPack } from "@/core/work-pack/build";
import { isAnalysisStale } from "@/lib/projects";
import { projectResult } from "@/mcp/tools";

describe("Decisions are consistent across paste, files and tools", () => {
  for (const [first, revised] of [
    ["$5000", "$7500"],
    ["₹50,000", "₹75,000"],
  ]) {
    it("keeps the revised price and both citations for " + first, () => {
      const request =
        "Build a website. Budget " +
        first +
        ". Revised budget is " +
        revised +
        ".";
      const file = assembleEvidence("", [
        {
          name: "brief.pdf",
          id: "brief",
          kind: "pdf",
          pages: [{ page: 1, text: request }],
        },
      ]);
      for (const result of [
        analyzeRequest(request),
        analyzeRequest(file.text, { sourcePages: file.pages }),
      ]) {
        expect(analysisResultSchema.safeParse(result).success).toBe(true);
        const prices = result.requirements.filter(
          (r) => r.category === "budget",
        );
        expect(prices.map((r) => [r.status, r.source_quote])).toEqual([
          ["superseded", first],
          ["confirmed", revised],
        ]);
        expect(prices[0].superseded_by).toBe(prices[1].id);
        for (const r of prices)
          expect(request.slice(r.source_start!, r.source_end!)).toBe(
            r.source_quote,
          );
        expect(
          projectResult("briefready_analyze", result).requirements,
        ).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              status: "confirmed",
              source_quote: revised,
            }),
          ]),
        );
      }
      expect(
        isAnalysisStale({ request, result: analyzeRequest(request) }),
      ).toBe(false);
    });
  }
  it("keeps a reply revision separate from the original evidence on reload", () => {
    const request = "Build a website. Budget $5000.";
    const result = replayReplies(
      analyzeRequest(request),
      "Revised budget is $7500.",
    );
    expect(analysisResultSchema.safeParse(result).success).toBe(true);
    expect(isAnalysisStale({ request, result })).toBe(false);
    expect(result.source_pages?.map((page) => page.kind)).toEqual([
      "text",
      "reply",
    ]);
    expect(
      result.requirements.find((r) => r.source_quote === "$7500")?.provenance,
    ).toBe("client_reply");
  });
  it("keeps a launch feature requested after a deferred item", () => {
    const result = analyzeRequest(
      "Build a website. Add a dashboard in phase 2 and a contact form now.",
    );
    expect(buildWorkPack(result).tasks.map((t) => t.title)).toEqual([
      "Website",
      "Contact form",
    ]);
  });
  it("treats price alternatives as open", () => {
    const result = analyzeRequest("Build a website. Budget $5000 or $7500.");
    expect(
      result.requirements
        .filter((r) => r.category === "budget")
        .map((r) => r.status),
    ).toEqual(["unclear", "unclear"]);
  });
  it("handles two prices separated by a conjunction", () => {
    const result = analyzeRequest(
      "Build a website. Budget $5000 and revised budget $7500.",
    );
    expect(
      result.requirements
        .filter((r) => r.category === "budget")
        .map((r) => r.status),
    ).toEqual(["superseded", "confirmed"]);
  });
  it("holds conflicting prices open", () => {
    const result = analyzeRequest(
      "Build a website. Budget $5000. Budget $7500.",
    );
    expect(
      result.requirements
        .filter((r) => r.category === "budget")
        .map((r) => r.status),
    ).toEqual(["unclear", "unclear"]);
  });
  it("keeps the newest amount in a single message", () => {
    const result = analyzeRequest(
      "Build a website. Budget was $5000, now $7500.",
    );
    expect(
      result.requirements
        .filter((r) => r.category === "budget")
        .map((r) => r.status),
    ).toEqual(["superseded", "confirmed"]);
  });
  it("preserves current work when a different feature is for later", () => {
    const result = analyzeRequest(
      "Build a website with a contact form now and a dashboard in phase 2.",
    );
    expect(buildWorkPack(result).tasks.map((t) => t.title)).toEqual([
      "Website",
      "Contact form",
    ]);
    expect(result.brief.find((s) => s.id === "later")?.body).toMatch(
      /dashboard/,
    );
    expect(
      result.brief
        .filter((s) => s.status === "confirmed")
        .map((s) => s.body)
        .join(" "),
    ).not.toMatch(/dashboard/);
  });
  it.each([
    "After launch, add a payment gateway.",
    "Add a dashboard later.",
    "We already have a dashboard now.",
    "A dashboard is optional for launch.",
    "Add a dashboard only if the budget allows.",
    "Payment gateway is not included in the first release.",
  ])("keeps %s out of delivery", (clause) => {
    const result = analyzeRequest("Build a website. " + clause);
    expect(buildWorkPack(result).tasks.map((t) => t.title)).toEqual([
      "Website",
    ]);
    expect(
      projectResult("briefready_get_work_pack", result).tasks,
    ).toHaveLength(1);
  });
});
