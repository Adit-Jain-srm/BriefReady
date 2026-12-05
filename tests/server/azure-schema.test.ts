import { describe, expect, it } from "vitest";
import { azureProposalSchema } from "@/server/providers/azure/schema";

describe("azureProposalSchema", () => {
  it("accepts question objects", () => {
    const parsed = azureProposalSchema.parse({
      candidates: [],
      questions: [
        {
          question: "What is the launch date?",
          priority: 1,
          category: "timeline",
        },
      ],
    });
    expect(parsed.questions?.[0]?.question).toBe("What is the launch date?");
  });

  it("coerces bare string questions into objects", () => {
    const parsed = azureProposalSchema.parse({
      candidates: [],
      questions: [
        "Who supplies final copy?",
        "Is the budget fixed at 8k?",
      ],
    });
    expect(parsed.questions).toHaveLength(2);
    expect(parsed.questions?.[0]).toMatchObject({
      question: "Who supplies final copy?",
      priority: 2,
    });
    expect(parsed.questions?.[1]?.question).toBe("Is the budget fixed at 8k?");
  });

  it("accepts alternate question text keys", () => {
    const parsed = azureProposalSchema.parse({
      candidates: [],
      questions: [{ text: "How many pages?" }],
    });
    expect(parsed.questions?.[0]?.question).toBe("How many pages?");
  });

  it("coerces excluded/included polarity synonyms", () => {
    const parsed = azureProposalSchema.parse({
      candidates: [
        {
          title: "No e-commerce",
          category: "feature",
          proposed_status: "unclear",
          source_quote: "No e-commerce",
          explanation: "Client rejected shop",
          polarity: "excluded",
        },
        {
          title: "Contact form",
          category: "feature",
          proposed_status: "confirmed",
          source_quote: "contact form",
          explanation: "",
          polarity: "INCLUDED",
        },
        {
          title: "Junk polarity",
          category: "other",
          proposed_status: "unclear",
          source_quote: "photos",
          explanation: "",
          polarity: "maybe",
        },
      ],
    });
    expect(parsed.candidates[0]?.polarity).toBe("exclude");
    expect(parsed.candidates[0]?.proposed_status).toBe("excluded");
    expect(parsed.candidates[1]?.polarity).toBe("include");
    expect(parsed.candidates[2]?.polarity).toBeUndefined();
  });
});
