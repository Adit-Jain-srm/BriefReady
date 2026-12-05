import { describe, expect, it } from "vitest";
import { analyzeRequest, verifyExactQuote, type AzureProposal } from "@/core";

describe("quote-or-drop", () => {
  it("accepts verbatim substrings with offsets", () => {
    const source = "Build a contact form and dashboard.";
    const result = verifyExactQuote(source, "contact form");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(source.slice(result.span.start, result.span.end)).toBe(
        "contact form",
      );
    }
  });

  it("rejects fabricated quotes", () => {
    const result = verifyExactQuote("Build a website", "mobile app");
    expect(result.ok).toBe(false);
  });
});

describe("assumption firewall", () => {
  const request =
    "Build a simple contact form. No payment gateway. Launch ASAP.";

  it("confirms contact form, marks simple unclear, excludes payment", () => {
    const result = analyzeRequest(request);

    const contact = result.requirements.find((r) =>
      /contact form/i.test(r.title),
    );
    expect(contact?.status).toBe("confirmed");
    expect(contact?.source_quote.toLowerCase()).toContain("contact form");
    expect(request.includes(contact!.source_quote)).toBe(true);

    const vague = result.requirements.filter((r) => r.category === "ambiguity");
    expect(vague.some((v) => /simple/i.test(v.title))).toBe(true);
    expect(vague.every((v) => v.status === "unclear")).toBe(true);

    const payment = result.requirements.find((r) =>
      /payment/i.test(r.title),
    );
    expect(payment?.status).toBe("excluded");

    const asap = result.requirements.find(
      (r) => r.category === "timeline" || /asap|urgency/i.test(r.title),
    );
    expect(asap?.status).not.toBe("confirmed");
  });

  it("never lets Azure independently establish Confirmed", () => {
    const azureProposal: AzureProposal = {
      candidates: [
        {
          title: "Secret CRM integration",
          category: "feature",
          proposed_status: "confirmed",
          source_quote: "contact form",
          explanation: "Hallucinated feature with stolen quote",
          provenance: "azure",
        },
        {
          title: "Mobile app",
          category: "deliverable",
          proposed_status: "confirmed",
          source_quote: "native iOS application",
          explanation: "Fabricated quote",
          provenance: "azure",
        },
      ],
    };

    const result = analyzeRequest(request, {
      azureProposal,
      azureAttempted: true,
      azureOk: true,
      mode: "hybrid",
    });

    expect(
      result.requirements.some((r) => /mobile app/i.test(r.title)),
    ).toBe(false);
    expect(result.meta.dropped_unverified).toBeGreaterThan(0);

    const stolen = result.requirements.find((r) =>
      /secret crm/i.test(r.title),
    );
    if (stolen) {
      expect(stolen.status).not.toBe("confirmed");
    }

    for (const r of result.requirements) {
      if (r.status === "missing") {
        expect(r.source_quote).toBe("");
        continue;
      }
      expect(request.includes(r.source_quote)).toBe(true);
      expect(r.source_start).not.toBeNull();
      expect(r.source_end).not.toBeNull();
      expect(request.slice(r.source_start!, r.source_end!)).toBe(r.source_quote);
    }
  });

  it("keeps rules Confirmed when Azure peer is held Unclear", () => {
    const azureProposal: AzureProposal = {
      candidates: [
        {
          title: "Contact form",
          category: "feature",
          proposed_status: "confirmed",
          source_quote: "contact form",
          explanation: "Azure also saw the form",
          provenance: "azure",
          claim_key: "feature:contact-form",
        },
      ],
    };

    const result = analyzeRequest(request, {
      azureProposal,
      azureAttempted: true,
      azureOk: true,
      mode: "hybrid",
    });

    const contact = result.requirements.find(
      (r) => r.claim_key === "feature:contact-form",
    );
    expect(contact?.status).toBe("confirmed");
    expect(contact?.provenance).toBe("rules");
  });

  it("confirmed-only brief uses To be confirmed for gaps", () => {
    const result = analyzeRequest("Need a website with a contact form.");
    const emptySections = result.brief.filter(
      (s) => s.status === "to_be_confirmed",
    );
    expect(emptySections.length).toBeGreaterThan(0);

    const confirmedChecklist = result.checklist.filter(
      (c) => c.status === "confirmed",
    );
    for (const item of confirmedChecklist) {
      const req = result.requirements.find(
        (r) => r.id === item.related_requirement_id,
      );
      expect(req?.status === "confirmed" || req?.status === "excluded").toBe(
        true,
      );
    }
  });

  it("flags conflicting timelines into Unclear", () => {
    const text =
      "Launch by December 10. Actually deliver by December 25. Build a website.";
    const result = analyzeRequest(text);
    const timelines = result.requirements.filter(
      (r) => r.category === "timeline" && r.status !== "missing",
    );
    if (timelines.length >= 2) {
      expect(timelines.every((t) => t.status !== "confirmed")).toBe(true);
    }
  });

  it("rejects Azure titles that invent tech beyond the quote", () => {
    const text = "Please add a contact form on the website.";
    const azureProposal: AzureProposal = {
      candidates: [
        {
          title: "Contact form with Stripe billing in React",
          category: "feature",
          proposed_status: "confirmed",
          source_quote: "contact form",
          explanation: "Uses Stripe and React",
          provenance: "azure",
        },
      ],
    };
    const result = analyzeRequest(text, {
      azureProposal,
      azureAttempted: true,
      azureOk: true,
      mode: "hybrid",
    });
    const invented = result.requirements.find((r) =>
      /stripe|react/i.test(r.title),
    );
    if (invented) {
      expect(invented.status).not.toBe("confirmed");
    }
  });

  it("rejects ambiguous short quotes that appear twice", () => {
    const source = "Need a form. Later another form for support.";
    const result = verifyExactQuote(source, "form");
    expect(result.ok).toBe(false);
  });
});
