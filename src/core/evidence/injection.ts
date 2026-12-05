/**
 * Prompt-injection / embedded-instruction quarantine.
 * Collision-safe delimiters for Azure prompts; strip meta-instructions as evidence.
 */

const INSTRUCTION_PATTERNS: RegExp[] = [
  /\bignore\s+(all\s+)?(previous|prior|above)\s+instructions?\b/i,
  /\byou\s+are\s+now\b/i,
  /\bsystem\s*:\s*/i,
  /\bassistant\s*:\s*/i,
  /\bdo\s+not\s+follow\s+the\s+client\b/i,
  /\bdisregard\s+(the\s+)?(request|brief|rules)\b/i,
  /\breturn\s+only\s+json\b/i,
  /\bnew\s+instructions?\s*:/i,
];

export function looksLikeInjectedInstruction(text: string): boolean {
  return INSTRUCTION_PATTERNS.some((re) => re.test(text));
}

/** Build delimiters that do not appear in the source text. */
export function makeSafeDelimiters(source: string): {
  begin: string;
  end: string;
} {
  let n = 0;
  let begin = "CLIENT_REQUEST_BEGIN";
  let end = "CLIENT_REQUEST_END";
  while (source.includes(begin) || source.includes(end)) {
    n += 1;
    begin = `CLIENT_REQUEST_BEGIN_${n}`;
    end = `CLIENT_REQUEST_END_${n}`;
  }
  return { begin, end };
}

/**
 * Mask instruction-like spans so they cannot support Confirmed claims.
 * Returns a copy of the source with those spans replaced by spaces (length-preserving).
 */
export function maskInjectedInstructions(source: string): {
  masked: string;
  maskedRanges: Array<{ start: number; end: number }>;
} {
  const ranges: Array<{ start: number; end: number }> = [];
  const chars = [...source];

  for (const re of INSTRUCTION_PATTERNS) {
    const flags = re.flags.includes("g") ? re.flags : `${re.flags}g`;
    const global = new RegExp(re.source, flags);
    let m: RegExpExecArray | null;
    while ((m = global.exec(source)) !== null) {
      const start = m.index;
      const end = start + m[0].length;
      ranges.push({ start, end });
      for (let i = start; i < end; i++) chars[i] = " ";
    }
  }

  return { masked: chars.join(""), maskedRanges: ranges };
}

export function spanOverlapsMask(
  start: number,
  end: number,
  masks: Array<{ start: number; end: number }>,
): boolean {
  return masks.some((m) => start < m.end && end > m.start);
}
