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
  it.each([
    "Deposit $500 or $750.",
    "Cancellation fee $500 or $750.",
    "Deposit USD 500–USD 750.",
  ])("keeps both amounts in %s out of the project price", (term) => {
    for (const prefix of ["", "Budget $5,000. "]) {
      const request = "Build a website. " + prefix + term;
      const file = assembleEvidence("", [
        {
          id: "brief",
          name: "scope.pdf",
          kind: "pdf",
          pages: [{ page: 1, text: request }],
        },
      ]);
      for (const result of [
        analyzeRequest(request),
        analyzeRequest(file.text, { sourcePages: file.pages }),
      ]) {
        const prices = result.requirements.filter(
          (r) => r.category === "budget" && r.status !== "missing",
        );
        expect(prices.map((r) => [r.source_quote, r.status])).toEqual(
          prefix ? [["$5,000", "confirmed"]] : [],
        );
      }
    }
  });
  it.each([
    "$5,000 to $7,500",
    "₹50,000–₹75,000",
    "from USD 5000 to USD 7500",
    "between $5000 and $7500",
  ])(
    "retains the complete range %s without fixing a contract price",
    (range) => {
      const request = "Build a website. Budget " + range + ".";
      const result = analyzeRequest(request);
      const prices = result.requirements.filter((r) => r.category === "budget");
      expect(prices).toHaveLength(1);
      expect(prices[0].status).toBe("unclear");
      expect(prices[0].source_quote).toBe(range);
      expect(
        request.slice(prices[0].source_start!, prices[0].source_end!),
      ).toBe(range);
      expect(analysisResultSchema.safeParse(result).success).toBe(true);
    },
  );
  it("distinguishes an explicit change from a budget range", () => {
    const result = analyzeRequest(
      "Build a website. The budget increased from $5,000 to $7,500.",
    );
    const prices = result.requirements.filter((r) => r.category === "budget");
    expect(prices.map((r) => [r.source_quote, r.status])).toEqual([
      ["$7,500", "confirmed"],
    ]);
  });
  it("does not split a comma-formatted deposit into implementation tasks", () => {
    const result = analyzeRequest(
      "Build a website. Budget $5,000 with a $1,000 deposit.",
    );
    expect(buildWorkPack(result).tasks.map((t) => t.title)).toEqual([
      "Website",
    ]);
    expect(
      result.requirements.find((r) => r.category === "budget")?.source_quote,
    ).toBe("$5,000");
  });
  it("retains three budget options while ignoring a separate list of deposit options", () => {
    const request =
      "Build a website. Budget $5000, $6000 or $7500. Deposit $500, $600 or $750.";
    const prices = analyzeRequest(request).requirements.filter(
      (r) => r.category === "budget",
    );
    expect(prices.map((r) => [r.source_quote, r.status])).toEqual([
      ["$5000", "unclear"],
      ["$6000", "unclear"],
      ["$7500", "unclear"],
    ]);
  });
  it("keeps a revised budget followed by a separate deposit", () => {
    const request =
      "Build a website. Budget was $5,000, now $7,500 and $500 deposit.";
    const prices = analyzeRequest(request).requirements.filter(
      (r) => r.category === "budget",
    );
    expect(prices.map((r) => [r.source_quote, r.status])).toEqual([
      ["$5,000", "superseded"],
      ["$7,500", "confirmed"],
    ]);
  });
  it("keeps timing attached to the named item across a mixed list", () => {
    for (const list of [
      "reporting in phase 2 and login now",
      "login for launch and reporting in phase 2",
    ]) {
      const result = analyzeRequest("Build a website. Add " + list + ".");
      expect(buildWorkPack(result).tasks.map((t) => t.title)).toEqual([
        "Website",
        "Login / authentication",
      ]);
      expect(result.brief.find((s) => s.id === "later")?.body).toMatch(
        /reporting/i,
      );
    }
  });
  it("adds a mobile deliverable once, even when introduced with a list verb", () => {
    const result = analyzeRequest("Build a website. We need a mobile app.");
    expect(
      buildWorkPack(result)
        .tasks.map((t) => t.title)
        .sort(),
    ).toEqual(["Mobile app", "Website"]);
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
    "Add a calendar in phase 2.",
    "We need a mobile app in phase 2.",
    "Add reporting later.",
    "We have a login already.",
    "Add login and a dashboard in phase 2.",
    "Add a calendar only if the budget allows.",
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
