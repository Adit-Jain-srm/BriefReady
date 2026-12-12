import { describe, expect, it } from "vitest";
import { analyzeRequest } from "@/core";
import { sanitizeClientAnalysis } from "@/server/security/sanitize-analysis";

describe("sanitizeClientAnalysis", () => {
  it("keeps sections backed by verified scope exclusions", () => {
    const analysis = analyzeRequest("Build a website with a contact form. Do not include an admin dashboard.");
    expect(analysis.requirements.some((r) => r.status === "excluded")).toBe(true);
    expect(sanitizeClientAnalysis(analysis).brief).toEqual(analysis.brief);
  });

  it("keeps Confirmed requirements with exact quotes", () => {
    const analysis = analyzeRequest(
      "Build a portfolio site with a contact form by June 2026.",
    );
    const result = sanitizeClientAnalysis(analysis);
    const confirmed = result.requirements.filter((r) => r.status === "confirmed");
    expect(confirmed.length).toBe(
      analysis.requirements.filter((r) => r.status === "confirmed").length,
    );
  });

  it("demotes forged Confirmed quotes", () => {
    const analysis = analyzeRequest(
      "Build a portfolio site with a contact form by June 2026.",
    );
    const forged = {
      ...analysis,
      requirements: analysis.requirements.map((r, index) =>
        index === 0 && r.status === "confirmed"
          ? {
              ...r,
              source_quote: "totally not in the source document at all",
            }
          : r,
      ),
    };
    const result = sanitizeClientAnalysis(forged);
    const first = forged.requirements[0];
    if (first?.status === "confirmed") {
      const sanitized = result.requirements.find((r) => r.id === first.id);
      expect(sanitized?.status).toBe("unclear");
    } else {
      // Fallback: inject an explicit forged row
      const withFake = sanitizeClientAnalysis({
        ...analysis,
        requirements: [
          {
            id: "r-fake",
            title: "Invented",
            category: "feature",
            status: "confirmed",
            polarity: "include",
            source_quote: "totally not in the source",
            source_start: 0,
            source_end: 10,
            explanation: "Forged",
            missing_details: [],
            provenance: "azure",
            claim_key: "feature:fake",
          },
          ...analysis.requirements,
        ],
        brief: [
          {
            id: "b-fake",
            heading: "Scope",
            body: "Invented",
            status: "confirmed",
            related_requirement_ids: ["r-fake"],
          },
        ],
      });
      expect(withFake.requirements.find((r) => r.id === "r-fake")?.status).toBe(
        "unclear",
      );
      expect(withFake.brief[0]?.status).toBe("to_be_confirmed");
    }
  });

  it("allows client_reply Confirmed with a quote in reply evidence", () => {
    const analysis = analyzeRequest("Build a website ASAP.");
    const replyEvidence = "Please include a $5k budget cap.";
    const result = sanitizeClientAnalysis({
      ...analysis,
      reply_evidence: replyEvidence,
      requirements: [
        {
          id: "r-reply",
          title: "Budget",
          category: "budget",
          status: "confirmed",
          polarity: "include",
          source_quote: "$5k budget cap",
          source_start: 0,
          source_end: 14,
          explanation: "From reply",
          missing_details: [],
          provenance: "client_reply",
          claim_key: "budget:amount",
        },
        ...analysis.requirements,
      ],
    });
    expect(result.requirements.find((r) => r.id === "r-reply")?.status).toBe(
      "confirmed",
    );
  });

  it("demotes client_reply Confirmed with a forged quote", () => {
    const analysis = analyzeRequest("Build a website ASAP.");
    const result = sanitizeClientAnalysis({
      ...analysis,
      reply_evidence: "Please include a $5k budget cap.",
      requirements: [
        {
          id: "r-reply-forged",
          title: "Payment gateway",
          category: "feature",
          status: "confirmed",
          polarity: "include",
          source_quote: "Include a payment gateway",
          source_start: 0,
          source_end: 26,
          explanation: "From reply",
          missing_details: [],
          provenance: "client_reply",
          claim_key: "feature:payment-gateway",
        },
      ],
    });

    expect(
      result.requirements.find((r) => r.id === "r-reply-forged")?.status,
    ).toBe("unclear");
  });
});
