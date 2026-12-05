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
});
