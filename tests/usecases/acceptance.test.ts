import { describe, expect, it } from "vitest";
import { analyzeRequest } from "@/core";
import { runAcceptance } from "@/server/usecases/acceptance";

describe("acceptance use-case", () => {
  it("keeps reviewed criteria on rebuild and never transfers a decision by id alone", () => {
    const analysis = analyzeRequest("Build a website with a contact form.");
    const first = runAcceptance({ analysis, action: "confirm" });
    if (!first.ok) throw Error(first.error);
    const prior = first.criteria;
    const rebuilt = runAcceptance({ analysis, criteria: prior });
    expect(rebuilt).toEqual(first);
    const different = analyzeRequest("Build a mobile app with a dashboard.");
    const replaced = runAcceptance({ analysis: different, criteria: prior });
    if (!replaced.ok) throw Error(replaced.error);
    expect(replaced.criteria.length).toBeGreaterThan(0);
    expect(replaced.criteria.every((c) => c.status === "proposed")).toBe(true);
  });

  it("builds and selectively confirms evidence-backed criteria", () => {
    const analysis = analyzeRequest(
      "Build a website with a contact form and an admin dashboard.",
    );
    const built = runAcceptance({ analysis });

    expect(built.ok).toBe(true);
    if (!built.ok) return;
    expect(built.criteria.length).toBeGreaterThan(0);

    const selected = built.criteria[0]!.id;
    const confirmed = runAcceptance({
      analysis,
      action: "confirm",
      ids: [selected],
    });

    expect(confirmed.ok).toBe(true);
    if (!confirmed.ok) return;
    expect(
      confirmed.criteria.find((criterion) => criterion.id === selected)?.status,
    ).toBe("confirmed");
    expect(
      confirmed.criteria
        .filter((criterion) => criterion.id !== selected)
        .every((criterion) => criterion.status === "proposed"),
    ).toBe(true);
  });

  it("preserves sibling confirmed status when confirming one id", () => {
    const analysis = analyzeRequest(
      "Build a website with a contact form and an admin dashboard.",
    );
    const built = runAcceptance({ analysis });
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    expect(built.criteria.length).toBeGreaterThan(1);

    const first = built.criteria[0]!;
    const second = built.criteria[1]!;
    const withFirst = runAcceptance({
      analysis,
      action: "confirm",
      ids: [first.id],
      criteria: built.criteria,
    });
    expect(withFirst.ok).toBe(true);
    if (!withFirst.ok) return;

    const withSecond = runAcceptance({
      analysis,
      action: "confirm",
      ids: [second.id],
      criteria: withFirst.criteria,
    });
    expect(withSecond.ok).toBe(true);
    if (!withSecond.ok) return;
    expect(withSecond.criteria.find((c) => c.id === first.id)?.status).toBe(
      "confirmed",
    );
    expect(withSecond.criteria.find((c) => c.id === second.id)?.status).toBe(
      "confirmed",
    );
  });

  it("rejects every criterion when reject has no id filter", () => {
    const analysis = analyzeRequest(
      "Build a website with a contact form and an admin dashboard.",
    );
    const outcome = runAcceptance({ analysis, action: "reject" });

    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.criteria.length).toBeGreaterThan(0);
    expect(
      outcome.criteria.every((criterion) => criterion.status === "rejected"),
    ).toBe(true);
  });
});
