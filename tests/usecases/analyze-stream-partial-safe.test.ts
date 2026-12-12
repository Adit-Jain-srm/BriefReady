import { describe, expect, it } from "vitest";
import { runAnalyzeStream } from "@/server/usecases/analyze-stream";

describe("stream partials are export-safe previews", () => {
  it("partial events only expose preview fields (no snapshot/export payload)", async () => {
    process.env.BRIEFREADY_FORCE_RULES = "1";
    const partials = [];
    for await (const event of runAnalyzeStream({
      request:
        "Need a brochure site with contact form and a fixed budget of $4000 by April.",
    })) {
      if (event.event === "partial") partials.push(event.data);
    }
    expect(partials.length).toBeGreaterThan(0);
    for (const partial of partials) {
      expect(partial).toHaveProperty("requirements");
      expect(partial).toHaveProperty("readiness");
      expect(partial).toHaveProperty("mode");
      expect(partial).not.toHaveProperty("brief");
      expect(partial).not.toHaveProperty("snapshot");
      expect(partial).not.toHaveProperty("acceptance");
      expect(partial).not.toHaveProperty("work_pack");
      expect(partial).not.toHaveProperty("invention_audit");
    }
  });
});
