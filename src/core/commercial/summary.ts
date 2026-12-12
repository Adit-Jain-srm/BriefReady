import type { CommercialReport, CommercialTerm } from "./evaluate";

export function openTerms(report: CommercialReport) {
  return report.items.filter(
    (term): term is CommercialTerm & { question: string } =>
      Boolean(term.question),
  );
}

export function commercialQuestionsText(report: CommercialReport) {
  return openTerms(report)
    .map((item, i) => `${i + 1}. ${item.question}`)
    .join("\n");
}

export function commercialHeading(report: CommercialReport) {
  return `Commercial review · ${report.open} open · ${report.stated} stated`;
}

export function commercialLines(report: CommercialReport) {
  return report.items.map((term) => {
    const prefix = term.question ? `P${term.priority} · ` : "";
    const quote = term.evidence
      .filter((hit) => !hit.previous)
      .map(
        (hit) =>
          `${hit.source}${hit.lowConfidence ? " (check scan)" : ""} “${hit.quote}”`,
      )
      .join(" / ");
    return [
      `${prefix}${term.title} (${term.status})`,
      term.caution,
      quote,
      term.question && term.impact,
      term.question,
    ]
      .filter(Boolean)
      .join(" — ");
  });
}

export function commercialAppendix(report: CommercialReport) {
  return [
    "",
    "",
    commercialHeading(report),
    ...commercialLines(report).map((line) => "- " + line),
  ].join("\n");
}
