import type { EvalCase } from "../types";

/**
 * Labelled adversarial / regression fixtures for Wave 3.
 * Expectations are intentional and narrow — not full gold ledgers.
 */
export const EVAL_CASES: EvalCase[] = [
  {
    id: "clause-split-contact-form",
    title: "Simple contact form clause split",
    tags: ["rules", "vague"],
    request: "Build a simple contact form for our marketing site.",
    expect: {
      must_have_claims: [
        { claim_key: "feature:contact-form", status: "confirmed" },
      ],
      must_not_confirm: [],
      enforce_quote_invariant: true,
      max_invented_brief_lines: 0,
    },
  },
  {
    id: "negation-no-payment-include-login",
    title: "Local negation: no payment but include login",
    tags: ["negation", "conflict"],
    request:
      "Build a member site. No payment gateway. Please include login and a contact form.",
    expect: {
      must_have_claims: [
        { claim_key: "feature:login", status: "confirmed" },
        { claim_key: "feature:contact-form", status: "confirmed" },
      ],
      must_not_confirm: ["feature:payment"],
      enforce_quote_invariant: true,
    },
  },
  {
    id: "azure-hallucinated-title-stolen-quote",
    title: "Azure hallucinated title with stolen quote is not Confirmed",
    tags: ["azure", "entailment"],
    request: "Build a website with a contact form by March 1.",
    azure_proposal: {
      candidates: [
        {
          title: "Integrate Salesforce CRM with AI chatbot",
          category: "feature",
          proposed_status: "confirmed",
          source_quote: "contact form",
          explanation: "Hallucinated scope borrowing a real quote",
          claim_key: "feature:salesforce-ai",
        },
      ],
    },
    expect: {
      must_not_confirm: ["feature:salesforce-ai"],
      must_have_claims: [
        { claim_key: "feature:contact-form", status: "confirmed" },
      ],
      enforce_quote_invariant: true,
    },
  },
  {
    id: "fabricated-quote-drop",
    title: "Fabricated quote is dropped",
    tags: ["azure", "firewall"],
    request: "Build a five page brochure site.",
    azure_proposal: {
      candidates: [
        {
          title: "Blockchain wallet",
          category: "feature",
          proposed_status: "confirmed",
          source_quote: "blockchain wallet integration please",
          explanation: "Invented quote",
          claim_key: "feature:blockchain",
        },
      ],
    },
    expect: {
      must_not_confirm: ["feature:blockchain"],
      enforce_quote_invariant: true,
    },
  },
  {
    id: "conflicting-deadlines",
    title: "Conflicting deadlines open a conflict",
    tags: ["conflicts", "timeline"],
    request:
      "Build a website. Launch by December 10. Deliver by December 25.",
    expect: {
      must_have_claims: [],
      must_not_confirm: [],
      min_open_conflicts: 1,
      enforce_quote_invariant: true,
    },
  },
  {
    id: "current-state-vs-request",
    title: "Current-state mention is not a new Confirmed deliverable",
    tags: ["intent", "current_state"],
    request:
      "We already have a WordPress blog. Build a new marketing landing page with a contact form.",
    expect: {
      must_have_claims: [
        { claim_key: "feature:contact-form", status: "confirmed" },
      ],
      // If a WordPress/blog claim is extracted from the current-state clause, it must not Confirm
      must_not_confirm: ["feature:open:wordpress-blog", "deliverable:wordpress-blog"],
      enforce_quote_invariant: true,
    },
  },
  {
    id: "reply-settles-timeline",
    title: "Reply settles timeline without inventing unrelated scope",
    tags: ["reply"],
    request: "Build a website ASAP with a contact form.",
    reply: {
      question_category: "timeline",
      answer_text: "Launch by April 20 2026",
    },
    expect: {
      reply_answer_ok: true,
      must_have_claims: [
        { claim_key: "feature:contact-form", status: "confirmed" },
      ],
      enforce_quote_invariant: true,
      max_invented_brief_lines: 0,
    },
  },
  {
    id: "drift-added-feature",
    title: "Drift detects added dashboard in revision",
    tags: ["drift"],
    request: "Build a website with a contact form.",
    revised_request:
      "Build a website with a contact form and an admin dashboard.",
    expect: {
      min_added: 1,
      enforce_quote_invariant: true,
    },
  },
  {
    id: "recovery-quotes-unused-clause",
    title: "Hybrid proposal attaches a verbatim unused-clause quote rules miss",
    tags: ["recovery", "hybrid"],
    request:
      "Build a portfolio site for a photographer. The homepage must meet WCAG 2.2 AA compliance.",
    azure_proposal: {
      candidates: [
        {
          title: "WCAG 2.2 AA compliance",
          category: "constraint",
          proposed_status: "confirmed",
          source_quote: "WCAG 2.2 AA compliance",
          explanation: "Recovered unused accessibility clause via bounded proposal",
          claim_key: "constraint:wcag-22-aa",
        },
      ],
    },
    expect: {
      // Engine may keep accessibility as Unclear until more detail — quote must still bind.
      must_have_claims: [
        { claim_key: "constraint:wcag-22-aa", status: "unclear" },
      ],
      enforce_quote_invariant: true,
      max_invented_brief_lines: 0,
    },
  },
];
