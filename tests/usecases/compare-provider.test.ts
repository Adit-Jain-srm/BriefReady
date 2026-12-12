import { afterEach, expect, it, vi } from "vitest";
import { runCompare } from "@/server/usecases/compare";
import { getProposalProvider } from "@/server/providers";

vi.mock("@/server/providers", () => ({ getProposalProvider: vi.fn() }));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

it("analyses identical requests once and reports no drift", async () => {
  vi.stubEnv("BRIEFREADY_FORCE_RULES", "0");
  const propose = vi.fn().mockResolvedValue({ ok: true, proposal: { candidates: [], questions: [] } });
  vi.mocked(getProposalProvider).mockReturnValue({ kind: "azure", configured: true, propose });
  const request = "Build a marketing website with a contact form.";
  const result = await runCompare({ baseline: request, revised: request });
  expect(propose).toHaveBeenCalledOnce();
  expect(result.ok).toBe(true);
  if (result.ok) expect(result.report.items.every((row) => row.kind === "unchanged")).toBe(true);
});

it("compares both sides with rules when one provider call fails", async () => {
  vi.stubEnv("BRIEFREADY_FORCE_RULES", "0");
  const propose = vi.fn()
    .mockResolvedValueOnce({ ok: true, proposal: { candidates: [], questions: [] } })
    .mockResolvedValueOnce({ ok: false, error: "Timeout" });
  vi.mocked(getProposalProvider).mockReturnValue({ kind: "azure", configured: true, propose });
  const result = await runCompare({
    baseline: "Build a website with a contact form.",
    revised: "Build a website with a contact form and a blog.",
  });
  expect(result.ok).toBe(true);
  if (result.ok) {
    expect(result.baseline.meta.mode).toBe("rules-only");
    expect(result.revised.meta.mode).toBe("rules-only");
  }
});
