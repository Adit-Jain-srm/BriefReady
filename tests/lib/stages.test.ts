import { describe, expect, it } from "vitest";
import { WORKSPACE_STAGES, workspaceStageOrder } from "@/lib/stages";

describe("workspace stage catalog", () => {
  it("orders Analyse → Resolve → Brief → Protect", () => {
    expect(workspaceStageOrder()).toEqual([
      "analyse",
      "resolve",
      "brief",
      "protect",
    ]);
  });

  it("exposes four numbered blurbs matching the product story", () => {
    expect(WORKSPACE_STAGES.map((s) => s.id)).toEqual([
      "analyse",
      "resolve",
      "brief",
      "protect",
    ]);
    expect(WORKSPACE_STAGES[0]!.label).toBe("Analyse");
    expect(WORKSPACE_STAGES[1]!.label).toBe("Resolve");
    expect(WORKSPACE_STAGES[2]!.label).toBe("Brief");
    expect(WORKSPACE_STAGES[3]!.label).toBe("Protect");
    expect(WORKSPACE_STAGES.map((s) => s.num)).toEqual([
      "01",
      "02",
      "03",
      "04",
    ]);
    expect(WORKSPACE_STAGES[0]!.blurb).toBe("Extract and verify");
    expect(WORKSPACE_STAGES[1]!.blurb).toBe("Ask and confirm");
    expect(WORKSPACE_STAGES[2]!.blurb).toBe("Plan and deliver");
    expect(WORKSPACE_STAGES[3]!.blurb).toMatch(/sign|snapshot|scope/i);
  });
});
