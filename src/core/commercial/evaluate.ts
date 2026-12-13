import { evidenceCorpus } from "@/core/evidence/corpus";
import { looksLikeInjectedInstruction } from "@/core/evidence/injection";
import {
  evidenceRegions,
  pageLabel,
  type SourcePage,
} from "@/core/evidence/sources";
import { normalize, hasTopic, recognize } from "./recognize";
import {
  questionId,
  termIds,
  terms,
  type TermId,
  type CommercialAnswers,
} from "./terms";

type CommercialInput = {
  original_request: string;
  source_pages?: SourcePage[];
  reply_evidence?: string;
  commercial_answers?: CommercialAnswers;
};

export type TermEvidence = {
  source: string;
  quote: string;
  start?: number;
  end?: number;
  previous?: boolean;
  lowConfidence?: boolean;
};

type Hit = TermEvidence & {
  value: string | boolean;
  document?: string;
  uncertainRevision?: boolean;
};
type Status = "Missing" | "Unclear" | "Conflict" | "Review" | "Stated";
export interface CommercialTerm {
  id: TermId;
  title: string;
  status: Status;
  priority: 1 | 2 | 3;
  impact: string;
  caution?: string;
  question: string | null;
  question_id: string;
  evidence: TermEvidence[];
}

export interface CommercialReport {
  items: CommercialTerm[];
  open: number;
  urgent: number;
  stated: number;
}

export const MAX_ANSWER = 1500;

// Avoid borrowing a price or a "TBD" from an adjacent decision. Keep
// conditional language together, as in "If cancelled, pay for work done".
function* clauses(body: string) {
  for (const part of body.matchAll(/(?:[^;.!?\n]|\.(?=\S))+[.!?]?/g)) {
    if (looksLikeInjectedInstruction(part[0])) continue;
    const sentence = part[0];
    let start = 0;
    for (const split of sentence.matchAll(
      /,\s+(?:and\s+)?|\s+(?:and|with|including)\s+/gi,
    )) {
      const left = normalize(
        sentence.slice(Math.max(start, split.index - 120), split.index),
      );
      const next = split.index + split[0].length;
      const right = normalize(
        sentence
          .slice(next, next + 90)
          .split(/,\s+|\s+(?:and|with|including)\s+/i)[0],
      );
      if (
        /^(?:if|when|on|upon|in case of|in the event of)\b/.test(left) ||
        !hasTopic(right) ||
        !(
          hasTopic(left) ||
          /\b(?:build|deliver|launch|ship|budget|total|price|cost|fee|project)\b/.test(
            left,
          )
        )
      )
        continue;
      yield {
        text: sentence.slice(start, split.index),
        index: part.index + start,
      };
      start = next;
    }
    yield { text: sentence.slice(start), index: part.index + start };
  }
}

function collect(input: CommercialInput) {
  const text = evidenceCorpus(input);
  const matches = new Map<TermId, Hit[]>(termIds.map((id) => [id, []]));
  const pages = input.source_pages
    ? evidenceRegions(input.source_pages)
    : [undefined];
  for (const page of pages) {
    const offset = page?.start ?? 0;
    const body = text.slice(offset, page?.end);
    // Preserve the original string and offsets, including soft wraps in a PDF.
    const joined = body.replace(
      /\b(net|within|up|source|post-launch|due|intellectual|\d+%?)\r?\n(?=\w)/gi,
      (wrap) => wrap.replace(/[\n\r]/g, " "),
    );
    for (const part of clauses(joined)) {
      const raw = part.text.trim();
      const normalized = normalize(raw);
      if (!raw) continue;
      const start = offset + part.index + part.text.indexOf(raw);
      const end = start + raw.length;
      const fromReply = start > input.original_request.length;
      const source = page
        ? pageLabel(page)
        : fromReply
          ? "Client reply"
          : "Request";
      const lowConfidence = (page?.confidence ?? 100) < 65;
      for (const id of termIds) {
        const result = recognize(id, normalized);
        if (!result) continue;
        const list = matches.get(id)!;
        const document = page?.source_id ?? source;
        const value = lowConfidence ? false : result.value;
        const correction =
          /^(?:updated?|revised|correction|instead|new terms)\b/i.test(raw);
        if (value && (correction || page?.revision)) {
          for (let i = list.length - 1; i >= 0; i--) {
            const hit = list[i];
            if (hit.previous || (!correction && hit.document === document))
              break;
            hit.previous = true;
          }
        }
        list.push({
          document,
          source,
          start,
          end,
          quote: text.slice(start, end),
          value,
          lowConfidence,
          uncertainRevision: !value && Boolean(correction || page?.revision),
        });
      }
    }
  }
  return matches;
}

// Short answers such as "two rounds" have meaning only under their own question.
// Never insert these into the technical brief or the shared quote offsets.
export function checkCommercialAnswer(id: TermId, answer: string) {
  if (
    !answer ||
    answer.length > MAX_ANSWER ||
    looksLikeInjectedInstruction(answer)
  )
    return false;
  const normalized = normalize(answer);
  const decision = recognize(id, normalized, true)?.value;
  if (!decision) return false;
  const values = new Set<string>();
  for (const part of clauses(answer)) {
    const text = normalize(part.text);
    // A second clause such as "80% on delivery" describes payment timing,
    // not another proposed deposit.
    const inheritTopic = id !== "deposit" || !hasTopic(text);
    const value = recognize(id, text, inheritTopic)?.value;
    if (typeof value === "string") values.add(value);
  }
  // The entire reply can contain a project total alongside a deposit.
  // Only use amounts verified in their own clause.
  if (values.size > 1) return false;
  if (typeof decision === "string")
    return values.values().next().value ?? false;
  return decision;
}

function warning(id: TermId, value: boolean | string) {
  if (id === "deposit" && value === "0")
    return {
      caution: "Work starts without an advance.",
      question:
        "Can we confirm that work starts without a deposit, and how will the first payment be triggered?",
    };
  if (id === "revisions" && value === "unlimited")
    return {
      caution: "There is no cap on feedback rounds.",
      question:
        "Are unlimited revisions intentional, or should we agree on a limit and a fee for extra rounds?",
    };
  if (id === "maintenance" && value === "unlimited")
    return {
      caution: "Support has no end date.",
      question:
        "Is indefinite support intentional, or should we agree on an end date and renewal terms?",
    };
}

function evaluateTerm(
  id: TermId,
  input: CommercialInput,
  hits: Hit[],
): CommercialTerm {
  const term = terms[id];
  const answer = input.commercial_answers?.[id]?.trim();
  const accepted = answer && checkCommercialAnswer(id, answer);
  if (answer && accepted) {
    for (const hit of hits) hit.previous = true;
    hits.push({ source: "Client answer", quote: answer, value: accepted });
  }

  const current = hits.filter((hit) => !hit.previous);
  // Compare only like-for-like values. Two different descriptions of a
  // responsibility do not establish a contradiction by themselves.
  const distinct = new Set(
    current.map((hit) => hit.value).filter((v) => typeof v === "string"),
  );
  // A deposit or cancellation fee may be quoted both as a percentage and in currency.
  const mixedUnits =
    (id === "deposit" || id === "cancellation") &&
    distinct.size === 2 &&
    !distinct.has("0") &&
    [...distinct].filter((value) => value.endsWith("%")).length === 1;
  const specific =
    current.find((hit) => typeof hit.value === "string") ??
    current.find((hit) => hit.value);
  const risk = specific && warning(id, specific.value);
  const status: Status = !current.length
    ? "Missing"
    : !mixedUnits && distinct.size > 1
      ? "Conflict"
      : !specific ||
          mixedUnits ||
          current.some((hit) => hit.lowConfidence || hit.uncertainRevision)
        ? "Unclear"
        : risk && !accepted
          ? "Review"
          : "Stated";
  let priority = term.priority;
  if (status === "Conflict" || risk) priority = 1;
  else if (term.context?.test(input.original_request))
    priority = priority === 3 ? 2 : 1;
  const question =
    status === "Stated"
      ? null
      : status === "Conflict"
        ? `The project notes disagree about ${term.title === "IP ownership" ? term.title : term.title.toLowerCase()}. ${term.question}`
        : (risk?.question ?? term.question);
  const evidence: TermEvidence[] = [];
  const seen = new Set<string>();
  // Show conflicting values before duplicate mentions. Retain earlier terms for comparison.
  for (const hit of [
    ...current.filter((h) => h.value),
    ...current.filter((h) => !h.value),
    ...hits.filter((h) => h.previous).reverse(),
  ]) {
    const key = String(hit.previous) + "|" + String(hit.value);
    if (seen.has(key)) continue;
    seen.add(key);
    const { source, quote, start, end, previous, lowConfidence } = hit;
    evidence.push({ source, quote, start, end, previous, lowConfidence });
    if (evidence.length === 4) break;
  }
  return {
    id,
    title: term.title,
    status,
    priority,
    impact: term.impact,
    caution: risk?.caution,
    question,
    question_id: questionId(id),
    evidence,
  };
}

const order = { Conflict: 0, Review: 1, Unclear: 2, Missing: 3, Stated: 4 };

export function evaluateCommercial(input: CommercialInput): CommercialReport {
  const matches = collect(input);
  const items = termIds.map((id) => evaluateTerm(id, input, matches.get(id)!));
  items.sort(
    (a, b) =>
      Number(!a.question) - Number(!b.question) ||
      a.priority - b.priority ||
      order[a.status] - order[b.status],
  );
  const open = items.filter((item) => item.question);
  return {
    items,
    open: open.length,
    urgent: open.filter((item) => item.priority === 1).length,
    stated: items.length - open.length,
  };
}

// Derive the report on every trust boundary so old drafts work and a posted
// summary cannot invent commercial decisions, questions or quotations.
export function withCommercial<T extends CommercialInput>(input: T) {
  return { ...input, commercial: evaluateCommercial(input) };
}
