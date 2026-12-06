import { describe, expect, it } from "vitest";
import { analyzeRequest } from "@/core";
import { runCompare } from "@/server/usecases/compare";
import { runReply } from "@/server/usecases/reply";
import { parseStageParam } from "@/components/workspace/WorkspaceStore";
import { workspaceStageOrder } from "@/lib/stages";

describe("F1 workflow contracts", () => {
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
