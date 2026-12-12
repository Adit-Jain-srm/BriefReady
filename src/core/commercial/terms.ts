/** The order here breaks ties within a priority band. */
export const termIds = [
  "payment",
  "deposit",
  "ownership",
  "cancellation",
  "revisions",
  "milestones",
  "licensing",
  "handover",
  "maintenance",
] as const;

export type TermId = (typeof termIds)[number];
export type CommercialAnswers = Partial<Record<TermId, string>>;

type Term = {
  title: string;
  priority: 1 | 2 | 3;
  impact: string;
  question: string;
  context?: RegExp;
};

export const terms: Record<TermId, Term> = {
  payment: {
    title: "Payment terms",
    priority: 1,
    impact:
      "Without a due date or payment trigger, you and the client may expect the balance at different times.",
    question: "When can I invoice, and when is the outstanding balance due?",
  },
  deposit: {
    title: "Deposit",
    priority: 1,
    impact:
      "You could reserve time and start work before receiving any payment.",
    question:
      "What amount or percentage, if any, will be paid before work starts?",
  },
  ownership: {
    title: "IP ownership",
    priority: 1,
    impact:
      "You and the client may have different expectations about who can reuse the work or its source files.",
    question:
      "Who will own the final work and source files, and when would ownership transfer?",
  },
  cancellation: {
    title: "Cancellation",
    priority: 1,
    impact:
      "If work stops early, time already spent and reserved capacity could go unpaid.",
    question:
      "If either of us cancels, how will completed work, expenses and any deposit be settled?",
  },
  revisions: {
    title: "Revision limits",
    priority: 2,
    context:
      /\b(design|branding|logo|mockups?|illustrations?|feedback|edits?|revisions?)\b/i,
    impact:
      "Extra feedback rounds can extend the schedule and use up the agreed fee.",
    question:
      "How many revision rounds are included, and how should we handle additional changes?",
  },
  milestones: {
    title: "Milestones",
    priority: 2,
    context: /\b(phases?|stages?|sprints?|instal+ments?|milestones?)\b/i,
    impact: "A delayed sign-off could block the next phase or its payment.",
    question:
      "Which milestones need approval, who signs off, and what triggers each payment?",
  },
  licensing: {
    title: "Licensing",
    priority: 2,
    context:
      /\b(stock|assets?|fonts?|music|third[- ]party|plugins?|templates?|licen[cs]es?)\b/i,
    impact:
      "Usage restrictions or recurring licence fees could surface after delivery.",
    question:
      "What usage rights are needed, and who will obtain and pay for any third-party licences?",
  },
  handover: {
    title: "Handover",
    priority: 3,
    context:
      /\b(handover|migration|hosting|credentials|source (?:files|code)|deployment)\b/i,
    impact:
      "Missing files, credentials or account access can delay launch or leave you managing client systems.",
    question:
      "Who will deliver the files, transfer access and take responsibility for deployment?",
  },
  maintenance: {
    title: "Maintenance",
    priority: 3,
    context:
      /\b(maintenance|ongoing|post[- ]launch|hosting|support|retainer)\b/i,
    impact:
      "Unpriced support requests could continue long after the project ends.",
    question:
      "What support is included after handover, for how long, and how will ongoing work be billed?",
  },
};

export function questionId(id: TermId) {
  return `commercial-${id}`;
}
