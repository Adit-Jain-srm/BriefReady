/** Keep invoice windows, part payments and contract wording out of scope claims. */
export function isCommercialValue(
  source: string,
  start: number,
  end: number,
  category: string,
) {
  if (
    category !== "budget" &&
    category !== "timeline" &&
    category !== "feature"
  )
    return false;
  const before =
    source
      .slice(Math.max(0, start - 95), start)
      .split(/[.!?;\n]|,\s+|\band\b/i)
      .at(-1) ?? "";
  const after = source.slice(end, end + 85).split(/[.!?;\n]|,\s+|\band\b/i)[0];
  const local = before + source.slice(start, end) + after;
  if (category === "budget") {
    if (
      /\b(?:budget|total (?:price|cost|fee)|project (?:cost|price|fee))\b/i.test(
        before,
      )
    )
      return false;
    return /\b(?:deposit|up[ -]?front|down payment|advance|instal+ment|balance|cancellation|kill fee|maintenance|retainer|late fee|per (?:hour|day|month|revision))\b/i.test(
      local,
    );
  }
  if (category === "timeline") {
    if (
      /\b(?:launch|deliver|finish|complete|ship|go live)\s*(?:it|the (?:site|app|project))?\s*$/i.test(
        before,
      )
    )
      return false;
    if (
      /\b(?:payment (?:gateway|integration|processing|processor|page|button|api|system|flow)|support (?:site|website|tickets?|chat|portal)|customer support)\b/i.test(
        local,
      )
    )
      return false;
    return /\b(?:payments?|invoice\w*|pay|paid|payable|balance|deposit|refund\w*|notice|maintenance|support|cancell?ation)\b/i.test(
      local,
    );
  }
  if (category === "feature") {
    const claim = source.slice(start, end);
    if (/^payment$/i.test(claim) && /\b(?:down|advance)[ -]$/i.test(before))
      return true;
    if (
      /\b(?:deposit|up[ -]?front|advance|down payment|cancellation fee|kill fee|revision rounds?|rounds? of revisions?)\b/i.test(
        claim,
      ) &&
      !/\b(?:gateway|checkout|processor|processing|integration|button|flow|cart|api|form|page|calculator|tracker|portal|module|system|feature)\b/i.test(
        claim,
      )
    )
      return true;
    if (
      /\b(?:gateway|checkout|processor|processing|integration|integrate|button|flow|cart|api|form|page|accept payments?|online payments?)\b/i.test(
        local,
      )
    )
      return false;
    return (
      /\b(?:payment|billing|paypal|stripe)\b/i.test(claim) &&
      /\b(?:final|upon|balance|due|invoice\w*|terms?|transfer\w*|ownership|deposit|fee|schedule|net\s?\d+|upfront|after|before|in full|received|via|milestone|instal+ment|on (?:delivery|launch|approval|completion|handover|receipt))\b/i.test(
        local,
      )
    );
  }
  return false;
}
