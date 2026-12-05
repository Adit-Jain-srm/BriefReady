/**
 * Feedback loop: reproduce Resolve-stage garbage conflicts/questions.
 * Exit 0 = clean (no fragment conflict sides / no duplicate feature spam)
 * Exit 1 = bug present
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function loadEnv(path) {
  try {
    const text = readFileSync(path, "utf8");
    for (const line of text.split(/\r?\n/)) {
      const t = line.trim();
      if (!t || t.startsWith("#")) continue;
      const i = t.indexOf("=");
      if (i < 0) continue;
      const k = t.slice(0, i).trim();
      const v = t.slice(i + 1).trim();
      if (!process.env[k]) process.env[k] = v;
    }
  } catch {
    // ignore
  }
}

loadEnv(resolve(process.cwd(), ".env"));

const REQUEST = `Please build a 5-page marketing website in Next.js with a contact form (name, email, message) that emails submissions to hello@example.com. Include an admin dashboard for viewing form submissions. Client will supply brand guidelines by 15 March. Budget is $4,500. Acceptance: mobile responsive, Lighthouse performance over 90, and sign-off from the marketing lead. Do not include a blog in v1.`;

const url = process.env.BRIEFREADY_REPRO_URL || "http://127.0.0.1:3000/api/analyze";

const res = await fetch(url, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ request: REQUEST }),
});
const data = await res.json();
if (!res.ok) {
  console.error("ANALYZE_FAIL", res.status, data);
  process.exit(2);
}

const conflicts = data.conflicts ?? [];
const questions = data.questions ?? [];
const requirements = data.requirements ?? [];

console.log("mode", data.meta?.mode, "azure_ok", data.meta?.azure_ok);
console.log("requirements", requirements.length);
console.log(
  "reqs sample",
  requirements.slice(0, 20).map((r) => ({
    id: r.id,
    title: r.title,
    status: r.status,
    polarity: r.polarity,
    cat: r.category,
    quote: r.source_quote?.slice(0, 80),
    provenance: r.provenance,
  })),
);
console.log(
  "conflicts",
  conflicts.map((c) => ({
    id: c.id,
    family: c.family,
    category: c.category,
    explanation: c.explanation,
    sides: c.sides.map((s) => ({
      title: s.title,
      quote: s.source_quote,
      claim_key: s.claim_key,
    })),
  })),
);
console.log(
  "questions",
  questions.map((q) => ({
    id: q.id,
    p: q.priority,
    addresses: q.addresses,
    q: q.question.slice(0, 120),
    related: q.related_requirement_ids,
  })),
);

const badTitle = /^(email|message\)|a blog)/i;
const fragmentConflict = conflicts.some((c) =>
  c.sides.some((s) => badTitle.test(s.title.trim()) || s.source_quote.length < 8),
);
const spamFeatureQs = questions.filter((q) =>
  /Which features must ship in the first version/i.test(q.question),
).length;
const duplicateAddresses = new Set(
  questions.map((q) => q.addresses?.toLowerCase()),
).size;

const megaFeatureConflict = conflicts.some(
  (c) =>
    c.family === "feature:open" ||
    (c.explanation?.includes("Include and exclude") &&
      c.sides?.length >= 3),
);

const failed =
  fragmentConflict || spamFeatureQs >= 4 || megaFeatureConflict;

console.log("CHECKS", {
  fragmentConflict,
  megaFeatureConflict,
  spamFeatureQs,
  questionCount: questions.length,
  conflictCount: conflicts.length,
  uniqueAddresses: duplicateAddresses,
  failed,
});

process.exit(failed ? 1 : 0);
