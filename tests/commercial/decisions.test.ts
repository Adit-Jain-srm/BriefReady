import { describe, expect, it } from "vitest";
import { assembleEvidence } from "@/core/evidence/sources";
import { applyReply } from "@/core/reply/apply";
import { analyzeRequest } from "@/core/pipeline/analyze";
import { projectResult } from "@/mcp/tools";
import { commercialLines } from "@/core/commercial/summary";
import type { TermId } from "@/core/commercial/terms";
import { checkCommercialAnswer } from "@/core/commercial/evaluate";

function term(id: TermId, ...parts: string[]) {
  const { text, pages } = assembleEvidence(
    "",
    parts.map((text, i) => ({
      id: "s" + i,
      kind: "pdf",
      name: i + ".pdf",
      pages: [{ page: 1, text }],
    })),
  );
  const { commercial } = analyzeRequest(text, { sourcePages: pages });
  return commercial.items.find((t) => t.id === id)!;
}

describe("commercial decisions stay bound to their own terms", () => {
  it.each([
    ["cancellation", "Cancellation fee $500 or $750."],
    ["cancellation", "Cancellation fee USD 500 to USD 750."],
    ["deposit", "Deposit $500 or $750."],
    ["deposit", "Deposit USD 500–USD 750."],
    ["cancellation", "Cancel the $5000 contract."],
    ["cancellation", "A $5000 project with cancellation terms."],
  ] as const)("leaves %s open for %s", (id, text) => {
    const row = term(id, text);
    expect(row.status).toBe("Unclear");
    expect(row.question).toBeTruthy();
    expect(checkCommercialAnswer(id, text)).toBeFalsy();
    const analysis = analyzeRequest(text);
    expect(
      JSON.stringify(projectResult("briefready_get_gaps", analysis)),
    ).toContain(row.question);
    expect(commercialLines(analysis.commercial).join(" ")).toContain("Unclear");
  });

  it("distinguishes a cancellation fee from the contract total and deposit", () => {
    const terms = "The $5000 contract has a $500 cancellation fee.";
    expect(checkCommercialAnswer("cancellation", terms)).toBe("$500");
    expect(term("cancellation", terms, "Cancellation fee $500.").status).toBe(
      "Stated",
    );
    expect(
      checkCommercialAnswer("deposit", "If cancelled pay $500."),
    ).toBeFalsy();
    expect(
      checkCommercialAnswer("cancellation", "If cancelled pay $500."),
    ).toBe("$500");
    expect(checkCommercialAnswer("cancellation", "Cancellation is $500.")).toBe(
      "$500",
    );
    expect(
      checkCommercialAnswer(
        "cancellation",
        "Cancel the $5000 contract for a $500 fee.",
      ),
    ).toBe("$500");
    expect(
      checkCommercialAnswer("deposit", "20% deposit, 80% on delivery."),
    ).toBe("20%");
  });

  it.each([
    ["No cancellation fee.", "Cancellation fee $500."],
    ["Cancellation fee $750.", "Cancellation fee $500."],
    ["Cancellation fee 25%.", "Cancellation fee 40%."],
    [
      "Cancellation fee $750 (non-refundable).",
      "Cancellation fee $500 (non-refundable).",
    ],
    ["Cancellation fee waived.", "Cancellation fee 20% of the balance."],
    ["Cancellation fee is zero.", "Cancellation fee $500."],
    ["No cancellation charges.", "Cancellation fee $500."],
  ])(
    "keeps contradictory fees visible in the radar and exports",
    (one, two) => {
      const cancellation = term("cancellation", one, two);
      expect(cancellation.status).toBe("Conflict");
      expect(cancellation.question).toBeTruthy();
      expect(cancellation.evidence.map((e) => e.quote)).toEqual([one, two]);
      const analysis = analyzeRequest(one + " " + two);
      expect(commercialLines(analysis.commercial).join(" ")).toContain(two);
    },
  );

  it("accepts a supported revision and recognises equivalent currency", () => {
    const same = term(
      "cancellation",
      "Cancellation fee $500.",
      "Cancellation fee USD 500.",
    );
    expect(same.status).toBe("Stated");
    const revised = term(
      "cancellation",
      "No cancellation fee.",
      "Revised cancellation fee $500.",
    );
    expect(revised.status).toBe("Stated");
    expect(revised.evidence.find((e) => !e.previous)?.quote).toContain("$500");
  });

  it("does not borrow a project total as the deposit", () => {
    const budget = "Budget $5000 with a deposit required.";
    expect(term("deposit", budget).status).toBe("Unclear");
    expect(checkCommercialAnswer("deposit", budget)).toBeFalsy();
    expect(
      checkCommercialAnswer(
        "deposit",
        "A $5000 project with a deposit required.",
      ),
    ).toBeFalsy();
    expect(
      term("deposit", "Project total $5000 including a deposit.").status,
    ).toBe("Unclear");
    expect(
      term("deposit", "A $5000 project with a deposit required.").status,
    ).toBe("Unclear");
    expect(term("deposit", budget, "Deposit $1000.").status).toBe("Stated");
    expect(
      term("deposit", "Budget $5000 with a $1000 deposit.", "Deposit $1000.")
        .status,
    ).toBe("Stated");
  });

  it("rejects replies that explicitly answer another question", () => {
    const analysis = analyzeRequest("Build a website.");
    const reply = (fee: string, support: string) =>
      applyReply({
        analysis,
        answers: [
          { question_id: "commercial-cancellation", answer_text: fee },
          { question_id: "commercial-maintenance", answer_text: support },
        ],
      });
    expect(
      checkCommercialAnswer("maintenance", "Payment due within 30 days."),
    ).toBeFalsy();
    expect(checkCommercialAnswer("maintenance", "Net: 30 days.")).toBeFalsy();
    expect(
      checkCommercialAnswer("maintenance", "Pay within 30 days."),
    ).toBeFalsy();
    expect(
      checkCommercialAnswer("maintenance", "Invoices due within 30 days."),
    ).toBeFalsy();
    expect(
      reply("Deposit 35%.", "Net 30 days.").applied.map((a) => a.ok),
    ).toEqual([false, false]);
    expect(reply("$500", "30 days").applied.map((a) => a.ok)).toEqual([
      true,
      true,
    ]);
  });

  it.each(["deposit", "advance", "down payment"])(
    "keeps %s out of tasks without losing a real gateway",
    (name) => {
      const request = "Build a website with a 30% " + name;
      expect(
        projectResult(
          "briefready_get_work_pack",
          analyzeRequest(request + "."),
        ),
      ).toEqual({
        tasks: [expect.objectContaining({ title: "Website" })],
      });
      const analysis = analyzeRequest(request + ", include a payment gateway.");
      expect(
        JSON.stringify(projectResult("briefready_get_work_pack", analysis)),
      ).not.toMatch(/deposit|down payment|advance/i);
      expect(
        analysis.requirements.some(
          (r) => r.claim_key === "feature:payment" && r.status === "confirmed",
        ),
      ).toBe(true);
    },
  );
});
