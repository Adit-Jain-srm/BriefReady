/**
 * Compose a client-facing clarification message without restating scope as fact.
 */

import type {
  AnalysisResult,
  ClarificationQuestion,
  RequirementCategory,
} from "@/core/domain";

export interface ClientMessage {
  subject: string;
  body: string;
  question_ids: string[];
}

function isOpenCategory(
  analysis: AnalysisResult,
  category: RequirementCategory,
): boolean {
  return analysis.gaps.some(
    (gap) =>
      gap.category === category &&
      (gap.coverage === "missing" || gap.coverage === "unclear"),
  );
}

function isUnresolvedQuestion(
  analysis: AnalysisResult,
  question: ClarificationQuestion,
): boolean {
  const requirements = new Map(
    analysis.requirements.map((requirement) => [requirement.id, requirement]),
  );
  const openConflictRequirementIds = new Set(
    analysis.conflicts
      .filter((conflict) => conflict.resolution === "open")
      .flatMap((conflict) => conflict.sides.map((side) => side.requirement_id)),
  );

  if (question.related_requirement_ids.length > 0) {
    return question.related_requirement_ids.some((id) => {
      const requirement = requirements.get(id);
      return (
        requirement?.status === "missing" ||
        requirement?.status === "unclear" ||
        openConflictRequirementIds.has(id)
      );
    });
  }

  if (question.category === "ambiguity") {
    return analysis.ambiguities.length > 0;
  }
  return isOpenCategory(analysis, question.category);
}

export function buildClientMessage(
  analysis: AnalysisResult,
  questionIds: string[],
): ClientMessage {
  const requested = new Set(questionIds);
  const questions = [
    ...analysis.commercial.items.flatMap((item) =>
      item.question && requested.has(item.question_id)
        ? [{ id: item.question_id, question: item.question }]
        : [],
    ),
    ...analysis.questions.filter(
      (question) =>
        requested.has(question.id) && isUnresolvedQuestion(analysis, question),
    ),
  ];
  const selectedIds = questions.map((question) => question.id);

  const body =
    questions.length === 0
      ? "Hello,\n\nThere are no selected unresolved questions to send.\n\nThank you."
      : [
          "Hello,",
          "",
          "To finalize the project brief, please answer the questions below:",
          "",
          ...questions.map(
            (question, index) => `${index + 1}. ${question.question}`,
          ),
          "",
          "Thank you.",
        ].join("\n");

  return {
    subject: "Project brief clarification questions",
    body,
    question_ids: selectedIds,
  };
}
