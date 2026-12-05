import { describe, expect, it } from "vitest";
import { analyzeRequest, analysisResultSchema } from "@/core";

describe("analyzeRequest attaches resolve artifacts", () => {
  it("includes dependency_graph and clarification_plan", () => {
    const result = analyzeRequest(
      "Build a 5-page bakery marketing site with a contact form, CMS, and launch in three weeks. Budget is 8k.",
    );

    expect(result.dependency_graph.nodes.length).toBeGreaterThan(0);
    expect(Array.isArray(result.dependency_graph.edges)).toBe(true);
    expect(result.clarification_plan).toMatchObject({
      question_ids: expect.any(Array),
      estimated_score: expect.any(Number),
      target_band: expect.any(String),
    });

    const validated = analysisResultSchema.safeParse(result);
    expect(validated.success).toBe(true);
  });
});
