/** Simple PII redaction before Azure calls. Restore for local display. */

export interface RedactionResult {
  text: string;
  map: Record<string, string>;
}

const PATTERNS: Array<{ name: string; re: RegExp }> = [
  { name: "EMAIL", re: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi },
  { name: "PHONE", re: /\b(?:\+?\d{1,3}[-.\s]?)?(?:\(?\d{2,4}\)?[-.\s]?)?\d{3,4}[-.\s]?\d{4}\b/g },
  { name: "CARD", re: /\b(?:\d[ -]*?){13,19}\b/g },
];

export function redactPii(input: string): RedactionResult {
  let text = input;
  const map: Record<string, string> = {};
  let counter = 0;

  for (const { name, re } of PATTERNS) {
    text = text.replace(re, (match) => {
      // Skip short digit runs that are likely budgets/dates (handled loosely)
      if (name === "CARD" && match.replace(/\D/g, "").length < 13) return match;
      if (name === "PHONE" && match.replace(/\D/g, "").length < 10) return match;
      counter += 1;
      const token = `[[${name}_${counter}]]`;
      map[token] = match;
      return token;
    });
  }

  return { text, map };
}

export function restorePii(text: string, map: Record<string, string>): string {
  let out = text;
  for (const [token, value] of Object.entries(map)) {
    out = out.split(token).join(value);
  }
  return out;
}

/** Recursively restore PII tokens in Azure proposal strings. */
export function restorePiiDeep<T>(value: T, map: Record<string, string>): T {
  if (!map || Object.keys(map).length === 0) return value;
  if (typeof value === "string") {
    return restorePii(value, map) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => restorePiiDeep(item, map)) as T;
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = restorePiiDeep(v, map);
    }
    return out as T;
  }
  return value;
}
