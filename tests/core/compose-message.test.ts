import { describe, expect, it } from "vitest";
import { analyzeRequest, buildClientMessage } from "@/core";

describe("client message composer", () => {
  it("includes selected unresolved questions without confirmed claims", () => {
    const analysis = analyzeRequest(
      "Build a website with a contact form as soon as possible.",
    );
    const question = analysis.questions.find(
      (candidate) => candidate.category === "timeline",
    );
    expect(question).toBeTruthy();

    const confirmedTitles = analysis.requirements
      .filter((requirement) => requirement.status === "confirmed")
      .map((requirement) => requirement.title);
    const message = buildClientMessage(analysis, [
      question!.id,
      "q-not-present",
    ]);

    expect(message.question_ids).toEqual([question!.id]);
    expect(message.body).toContain(question!.question);
    expect(message.body).not.toContain("q-not-present");
    for (const title of confirmedTitles) {
      expect(message.body).not.toContain(title);
    }
  });

  it("drops questions whose related requirement is already resolved", () => {
    const analysis = analyzeRequest("Build a website.");
    const question = analysis.questions.find(
      (candidate) => candidate.related_requirement_ids.length > 0,
    );
    expect(question).toBeTruthy();
    for (const requirementId of question!.related_requirement_ids) {
      const requirement = analysis.requirements.find(
        (candidate) => candidate.id === requirementId,
      );
      if (requirement) requirement.status = "confirmed";
    }

    const message = buildClientMessage(analysis, [question!.id]);
    expect(message.question_ids).toEqual([]);
    expect(message.body).not.toContain(question!.question);
  });
});
