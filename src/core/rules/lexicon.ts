/** Curated dictionaries for deterministic extraction and ambiguity detection. */

export const VAGUE_TERMS: Array<{
  term: string;
  explanation: string;
  clarification: string;
  priority: 1 | 2 | 3;
}> = [
  {
    term: "modern",
    explanation: "Design style is subjective without references.",
    clarification: "Which visual references or brand guidelines define the look?",
    priority: 2,
  },
  {
    term: "simple",
    explanation: "Complexity is undefined without scope boundaries.",
    clarification: "What should be included and explicitly left out?",
    priority: 1,
  },
  {
    term: "user-friendly",
    explanation: "Usability is not measurable without criteria.",
    clarification: "Which audience and success behaviours matter most?",
    priority: 2,
  },
  {
    term: "asap",
    explanation: "Urgency without a date is not a schedule.",
    clarification: "What is the hard delivery date or milestone?",
    priority: 1,
  },
  {
    term: "quickly",
    explanation: "Speed is relative without a deadline.",
    clarification: "By which date should the first version ship?",
    priority: 1,
  },
  {
    term: "soon",
    explanation: "No calendar date is attached.",
    clarification: "What is the target launch or review date?",
    priority: 1,
  },
  {
    term: "fast",
    explanation: "Performance or schedule intent is unclear.",
    clarification: "Is this about delivery speed, page performance, or both?",
    priority: 2,
  },
  {
    term: "nice",
    explanation: "Aesthetic preference needs concrete references.",
    clarification: "Can you share examples of sites or products you like?",
    priority: 3,
  },
  {
    term: "clean",
    explanation: "Visual density and style are unspecified.",
    clarification: "Any brand assets or reference layouts to follow?",
    priority: 3,
  },
  {
    term: "minimal",
    explanation: "Minimalism varies widely by stakeholder.",
    clarification: "Which elements are essential versus optional?",
    priority: 2,
  },
  {
    term: "intuitive",
    explanation: "Intuition differs by user segment.",
    clarification: "Who are the primary users and their top tasks?",
    priority: 2,
  },
  {
    term: "professional",
    explanation: "Tone and visual formality are undefined.",
    clarification: "Any brand guidelines or competitor examples?",
    priority: 3,
  },
  {
    term: "scalable",
    explanation: "Scale targets (users, data, features) are missing.",
    clarification: "What growth or load should the first version support?",
    priority: 2,
  },
  {
    term: "affordable",
    explanation: "Budget ceiling is not stated.",
    clarification: "What is the maximum budget for this phase?",
    priority: 1,
  },
  {
    term: "cheap",
    explanation: "Cost constraint is vague.",
    clarification: "What budget range should we plan within?",
    priority: 1,
  },
  {
    term: "etc",
    explanation: "Open-ended list leaves scope unbounded.",
    clarification: "Please list every required item explicitly.",
    priority: 1,
  },
  {
    term: "and more",
    explanation: "Open-ended scope expansion.",
    clarification: "What additional items are required versus optional?",
    priority: 1,
  },
  {
    term: "and so on",
    explanation: "Incomplete enumeration of requirements.",
    clarification: "Can you provide the full closed list?",
    priority: 1,
  },
];

export const HEDGE_PATTERNS: RegExp[] = [
  /\bmaybe\b/i,
  /\bmight\b/i,
  /\bprobably\b/i,
  /\bideally\b/i,
  /\bif possible\b/i,
  /\bperhaps\b/i,
  /\bnot sure\b/i,
  /\bunsure\b/i,
  /\bcould also\b/i,
  /\boptionally\b/i,
  /\broughly\b/i,
  /\bapproximately\b/i,
  // "around December" / "around 5 days" — not "website around it"
  /\baround\s+\d/i,
  /\baround\s+(january|february|march|april|may|june|july|august|september|october|november|december)\b/i,
  /\btbd\b/i,
  /\bto be decided\b/i,
  /\bhopefully\b/i,
  /\bpossibly\b/i,
];

export const NEGATION_PATTERNS: RegExp[] = [
  /\bno\b/i,
  /\bnot\b/i,
  /\bnever\b/i,
  /\bwithout\b/i,
  /\bdon't\b/i,
  /\bdo not\b/i,
  /\bdoes not\b/i,
  /\bwon't\b/i,
  /\bwill not\b/i,
  /\bnot needed\b/i,
  /\bnot required\b/i,
  /\bexclude\b/i,
  /\bexcluding\b/i,
];

export const FEATURE_PATTERNS: Array<{
  key: string;
  title: string;
  pattern: RegExp;
  missing: string[];
}> = [
  {
    key: "feature:contact-form",
    title: "Contact form",
    pattern: /\bcontact\s+forms?\b/i,
    missing: ["Required fields", "Submission destination", "Validation / spam handling"],
  },
  {
    key: "feature:login",
    title: "Login / authentication",
    pattern: /\b(log[\s-]?in|sign[\s-]?in|authentication|auth)\b/i,
    missing: ["Auth method (email, OAuth, SSO)", "Password reset", "Roles"],
  },
  {
    key: "feature:signup",
    title: "Sign up / registration",
    pattern: /\b(sign[\s-]?up|register|registration)\b/i,
    missing: ["Required fields", "Email verification"],
  },
  {
    key: "feature:dashboard",
    title: "Admin / dashboard",
    pattern: /\b(admin\s+dashboard|dashboard|admin\s+panel)\b/i,
    missing: ["Who can access it", "Key screens and actions"],
  },
  {
    key: "feature:payment",
    title: "Payment / checkout",
    pattern: /\b(payment|checkout|stripe|paypal|billing)\b/i,
    missing: ["Payment provider", "Currencies", "Refund rules"],
  },
  {
    key: "feature:search",
    title: "Search",
    pattern: /\bsearch\b/i,
    missing: ["What is searchable", "Filters"],
  },
  {
    key: "feature:cms",
    title: "CMS / content editing",
    pattern: /\b(cms|content\s+management|wordpress)\b/i,
    missing: ["Who edits content", "Which pages are editable"],
  },
  {
    key: "feature:analytics",
    title: "Analytics",
    pattern: /\b(analytics|google\s+analytics|tracking)\b/i,
    missing: ["Tool preference", "Events to track"],
  },
  {
    key: "feature:chat",
    title: "Chat / messaging",
    pattern: /\b(live\s+chat|chat\s+widget|messaging)\b/i,
    missing: ["Provider", "Hours of availability"],
  },
];

export const DELIVERABLE_PATTERNS: Array<{
  key: string;
  title: string;
  pattern: RegExp;
}> = [
  { key: "deliverable:website", title: "Website", pattern: /\b(website|web\s+site|site)\b/i },
  { key: "deliverable:landing", title: "Landing page", pattern: /\blanding\s+pages?\b/i },
  { key: "deliverable:webapp", title: "Web application", pattern: /\b(web\s+app|webapp|application)\b/i },
  { key: "deliverable:mobile", title: "Mobile app", pattern: /\b(mobile\s+app|ios|android)\b/i },
  { key: "deliverable:api", title: "API", pattern: /\b(api|rest\s+api|graphql)\b/i },
  { key: "deliverable:branding", title: "Branding", pattern: /\b(branding|logo\s+design|brand\s+identity)\b/i },
];

export const GAP_CATEGORIES: Array<{
  category:
    | "deliverable"
    | "pages"
    | "feature"
    | "timeline"
    | "content"
    | "responsibility"
    | "constraint"
    | "budget"
    | "acceptance"
    | "design"
    | "audience";
  label: string;
  covers: string[];
  question: string;
  priority: 1 | 2 | 3;
}> = [
  {
    category: "deliverable",
    label: "Deliverables and pages",
    covers: ["deliverable", "pages"],
    question: "What exact deliverables and pages or screens are required?",
    priority: 1,
  },
  {
    category: "feature",
    label: "Features and functionality",
    covers: ["feature"],
    question: "Which features must ship in the first version?",
    priority: 1,
  },
  {
    category: "timeline",
    label: "Timeline and deadlines",
    covers: ["timeline"],
    question: "What is the delivery date or milestone schedule?",
    priority: 1,
  },
  {
    category: "content",
    label: "Content and assets",
    covers: ["content"],
    question: "Who supplies copy, images and brand assets?",
    priority: 2,
  },
  {
    category: "responsibility",
    label: "Responsibilities",
    covers: ["responsibility"],
    question: "Who owns content, approvals, hosting and maintenance?",
    priority: 2,
  },
  {
    category: "constraint",
    label: "Technical constraints",
    covers: ["constraint"],
    question: "Any required stack, integrations or technical limits?",
    priority: 2,
  },
  {
    category: "budget",
    label: "Budget",
    covers: ["budget"],
    question: "What is the budget range for this phase?",
    priority: 1,
  },
  {
    category: "acceptance",
    label: "Acceptance criteria",
    covers: ["acceptance"],
    question: "How will we know the work is complete and accepted?",
    priority: 1,
  },
  {
    category: "design",
    label: "Design and brand direction",
    covers: ["design", "ambiguity"],
    question: "Are there brand guidelines or visual references to follow?",
    priority: 3,
  },
  {
    category: "audience",
    label: "Audience",
    covers: ["audience"],
    question: "Who are the primary users of this product?",
    priority: 2,
  },
];
