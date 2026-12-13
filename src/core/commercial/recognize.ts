import type { TermId } from "./terms";

const counts = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
];
export function normalize(text: string) {
  return text
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
    .replace(
      /\b(?:zero|one|two|three|four|five|six|seven|eight|nine|ten)\b/g,
      (word) => String(counts.indexOf(word)),
    );
}

// A mention alone never closes a question. Exclude software features that
// share vocabulary with commercial terms.
const mentions: Record<TermId, RegExp> = {
  payment:
    /\b(?:net[ -]?\d+|invoices?|invoicing|payable|payment(?! (?:gateway|integration|processing|processor|form|page|button|api|system|module|feature|flow))s?|pay|paid|balance|remainder|remaining (?:amount|\d+)|billing terms|fee due|unpaid project|pro bono)\b|%\s*(?:on|after|upon|at|within|at the end)\b/,
  deposit:
    /\b(?:deposits?|up[ -]?front|down[ -]?payment|advance(?: payment)?|(?:\d+%|half) (?:upon|on|at) (?:signing|kick[- ]?off|booking|start)|before (?:kick[- ]?off|work (?:starts|begins)))\b/,
  milestones:
    /\b(?:milestones?|phases?|staged payments|instal+ments?|checkpoints?|sign[- ]?offs?|stage payments?)\b/,
  revisions:
    /\b(?:revisions?|revision rounds?|rounds? of (?:edits|changes|feedback|amendments)|design changes|edits?)\b/,
  ownership:
    /\b(?:ip(?! address)|intellectual property|copyrights?|ownership|(?:all|exclusive) rights|owns? (?:(?:the|all) )?(?:final |finished )?(?:work|designs?|deliverables?|files?|code|artwork|logo))\b/,
  licensing:
    /\b(?:licen[cs](?:es?|ing|ed)|usage rights|royalt(?:y|ies)|commercial use|third[- ]party (?:assets|fonts|images)|stock (?:photos|images|assets|music))\b/,
  cancellation:
    /\b(?:cancell?ations?|cancels?|cancell?ed|terminat(?:e|es|ion|ed)|kill fee|early exit|project (?:ends|stops) early)\b/,
  handover:
    /\b(?:hand[ -]?over|handoff|hand off|source (?:files?|code)|editable files?|credentials|transfer (?:of )?access|deploy(?:s|ment)?|repository access)\b/,
  maintenance:
    /\b(?:maintenance|(?:unlimited|lifetime|indefinite|ongoing|technical|post[- ](?:launch|delivery)|continued|monthly|free) support|aftercare|bug fixes|retainer|(?:no|without) support(?! tickets?)|support (?:for|is|costs?|included|excluded)|\d+ (?:days?|weeks?|months?) (?:of )?support)\b/,
};

const excluded =
  /\b(?:none|excluded|(?:not|isn[’']t) (?:included|required|needed|applicable|provided|offered)|out of scope|waived|n\/a)\b/;
const money =
  /(?:[$₹€£]|\b(?:usd|inr|eur|gbp))\s*\d[\d,.]*|\b\d[\d,.]*\s*(?:usd|inr|eur|gbp|dollars|rupees)\b/;
const amounts = new RegExp(
  money.source + "|" + /\b\d+(?:\.\d+)?\s*%/.source,
  "g",
);
const amountOptions =
  /\d(?:%|\s*(?:usd|inr|gbp|eur|dollars|rupees))?\s*(?:or|to|[-–—/])\s*(?:[$₹€£]|usd|inr|gbp|eur)?\s*\d/;
const actor =
  /\b(?:we|you|us|me|i|our team|client|customer|designer|creator|developer|agency|freelancer|contractor|vendor|buyer|author|provider)\b/;
const duration =
  /\b(\d+)[ -]((?:business |calendar )?(?:days?|weeks?|months?|years?))\b/;
const endEvent =
  /\b(?:completion|delivery|handover|launch|approval|acceptance|sign[- ]?off|receipt|submission|final delivery|delivery of|project end)\b/;
const due =
  /\b(?:due|payable|pay|paid|payment|settled|balance|invoice|remainder)\b/;

function period(match: RegExpExecArray) {
  const amount = Number(match[1]);
  const unit = match[2].replace(/s$/, "");
  if (unit === "week") return "days:" + amount * 7;
  if (unit === "day" || unit === "calendar day") return "days:" + amount;
  return unit + ":" + amount;
}

function payment(s: string, reply: boolean) {
  const net = /\bnet[ -]?(\d{1,3})\b/.exec(s);
  if (net) return "days:" + Number(net[1]);
  // The trigger for a partial advance says nothing about the balance.
  if (
    mentions.deposit.test(s) &&
    !/\b(?:balance|remainder|remaining|in full|full payment)\b|100\s*%/.test(s)
  )
    return false;
  const window = duration.exec(s);
  if (
    window &&
    (reply || due.test(s)) &&
    !/\b(?:deposit|maintenance|support|notice)\b/.test(s)
  ) {
    return period(window);
  }
  if (
    /\b(?:unpaid project|pro bono|no (?:fee|payment) required|paid in full up[ -]?front|100% up[ -]?front)\b/.test(
      s,
    )
  )
    return true;
  if (
    /\b(?:due|paid|payable|pay|invoice[ds]?)\s+(?:on|by|every)\s+(?:the )?(?:\d|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|mon|tue|wed|thu|fri)/.test(
      s,
    )
  )
    return true;
  if (
    !reply &&
    /\b(?:ownership|copyright|ip|rights)\b/.test(s) &&
    !/\b(?:payable|due|balance)\b/.test(s)
  )
    return false;
  return (
    (reply || due.test(s) || s.includes("%")) &&
    (/\b(?:upon|on|after|at|before|against)\b/.test(s) ||
      reply ||
      /\bdue\b/.test(s)) &&
    endEvent.test(s)
  );
}

function deposit(s: string, reply: boolean) {
  if (
    /\b(?:no|without (?:a |an )?)\s*(?:deposit|advance|up[ -]?front|down payment)\b/.test(
      s,
    ) ||
    excluded.test(s) ||
    (reply && /^no[.!]?$/.test(s))
  )
    return "0";
  if (/\bhalf\b/.test(s)) return "50%";
  if (/\b(?:full|in full|everything)\s+up[ -]?front\b/.test(s)) return "100%";
  return commercialAmount(s);
}

// Compare fees in their stated units. Never infer a percentage from a price.
function commercialAmount(s: string) {
  const percent = /(\d+(?:\.\d+)?)\s*%/.exec(s);
  if (percent) {
    const value = Number(percent[1]);
    return value <= 100 && (value ? value + "%" : "0");
  }
  const amount = money.exec(s)?.[0].replace(/[,\s]/g, "").replace(/\.$/, "");
  if (!amount) return false;
  const number = Number(amount.match(/\d+(?:\.\d+)?/)?.[0]);
  const currency = amount
    .replace(/[\d.]/g, "")
    .replace(/usd|dollars/, "$")
    .replace(/inr|rupees/, "₹")
    .replace("gbp", "£")
    .replace("eur", "€");
  return number ? currency + number : "0";
}

function cancellationAmount(s: string, reply: boolean) {
  // In "the $5000 contract has a $500 cancellation fee" only the second
  // amount belongs to cancellation. A bare amount needs a direct question.
  const otherTerm = /\b(?:refund\w*|deposit|balance)\b/.test(s);
  for (const amount of s.matchAll(amounts)) {
    const end = amount.index + amount[0].length;
    const before = s.slice(Math.max(0, amount.index - 60), amount.index).trim();
    const after = s.slice(end, end + 60).trim();
    const bare = reply && !before && /^[.!]?$/.test(after);
    const explicit =
      /\b(?:cancellation|termination|kill)(?: (?:fees?|charges?|penalty))?\s*(?:of|is|:|=)?$/.test(
        before,
      ) ||
      /^(?:cancellation|termination|kill) (?:fees?|charges?|penalty)\b/.test(
        after,
      );
    const linked =
      /\b(?:pay|paid|charge[ds]?|fees?|penalty|due|payable|costs?)\s*(?:of|is|:)?$/.test(
        before,
      ) ||
      /^(?:fees?|charges?|penalty|(?:on|upon|for) cancellation)\b/.test(after);
    if (bare || explicit || (linked && !otherTerm))
      return commercialAmount(amount[0]);
  }
  return false;
}

function revisions(s: string, reply: boolean) {
  if (
    /\b(?:unlimited|unlimited rounds|as many as needed|no (?:limit|cap)|uncapped)\b/.test(
      s,
    )
  )
    return "unlimited";
  if (excluded.test(s) || /\bno (?:revisions|edits|changes)\b/.test(s))
    return "0";
  const count =
    /\b(\d+)\s*(?:rounds?|revisions?|edits?|changes?)\b|\b(?:revisions?|edits?|rounds?)\s*(?:(?:limit|capped at|up to|of|are|is|:|-)\s*)*(\d+)\b/.exec(
      s,
    );
  return (
    count?.[1] ??
    count?.[2] ??
    (reply && /^\d+\.?$/.test(s) ? String(parseInt(s)) : false)
  );
}

function ownership(s: string, reply: boolean) {
  if (/\b(?:does not|won't|will not|do not|no)\b/.test(s)) return false;
  if (
    !mentions.ownership.test(s) &&
    reply &&
    !/^(?:the )?(?:client|customer|buyer|designer|creator|developer|agency|freelancer|contractor|vendor|author|provider|we|us|you|me|i)(?:[., ]*(?:on|at|after|once|upon|when|owns?|retains?|keeps?|will own|from|following)\b.*)?[.!]?$/.test(
      s,
    )
  )
    return false;
  if (
    !reply &&
    !/\b(?:owns?|retains?|keeps?|holds?|vests?|belongs?|assigned?|assigns?|transfer(?:s|red)?|passes?|remains?|with|goes to)\b|\b(?:ownership|ip)\s*[:=-]/.test(
      s,
    )
  )
    return false;
  const owner =
    s.match(
      /\b(?:to|with|by|is|:)\s+(?:the )?(client|customer|buyer|designer|creator|developer|agency|freelancer|contractor|vendor|author|provider)\b/,
    )?.[1] ?? actor.exec(s)?.[0];
  if (!owner) return false;
  return /client|customer|buyer/.test(owner)
    ? "client"
    : /designer|creator|developer|freelancer|contractor|agency|vendor|author|provider/.test(
          owner,
        )
      ? "creator"
      : true;
}

function assess(id: TermId, s: string, reply: boolean) {
  switch (id) {
    case "payment":
      return payment(s, reply);
    case "deposit":
      return deposit(s, reply);
    case "revisions":
      return revisions(s, reply);
    case "ownership":
      return ownership(s, reply);
    case "milestones":
      if (
        /\bsign[- ]?off (?:notes?|history|log|summary|feedback|template)\b/.test(
          s,
        ) &&
        !/\b(?:milestones?|instal+ments?|phases?|each|every|after|upon)\b/.test(
          s,
        )
      )
        return false;
      if (
        /\b(?:no (?:interim )?milestones?|single (?:delivery|payment)|1 (?:delivery|payment))\b/.test(
          s,
        ) ||
        excluded.test(s)
      )
        return "none";
      return (
        (/\b(?:approv\w*|accept\w*|signs?[- ]?off|due|deliver\w*|pay\w*|review\w*)\b/.test(
          s,
        ) ||
          s.includes("%")) &&
        (actor.test(s) ||
          /\b(?:each|every|design|prototype|build|launch|draft|wireframes?|development|completion|final|on|upon|after)\b/.test(
            s,
          ))
      );
    case "cancellation": {
      if (
        /\b(?:no (?:cancellation |kill |termination )?(?:fees?|charges?)|(?:fees?|charges?) (?:is |are )?(?:waived|0(?!\d|\.\d))|free cancellation|cancellation is free)\b/.test(
          s,
        )
      )
        return "0";
      const fee = cancellationAmount(s, reply);
      if (fee) return fee;
      return (
        (/\b(?:paid?|pay\w*|bill\w*|invoic\w*|compensat\w*|charg\w*)\b/.test(
          s,
        ) &&
          /\b(?:work|time|hours|expenses|incurred|completed|done|pro[- ]?rata|full|to date)\b/.test(
            s,
          )) ||
        /\b(?:no (?:refunds?|(?:cancellation )?fee|cancellations?)|non[- ]?refundable|refund(?:ed)? (?:the )?(?:deposit|balance|in full)|full refund|deposit (?:is )?(?:refunded|forfeited|retained)|free (?:of charge|cancellation))\b/.test(
          s,
        ) ||
        (/\brefund\w*\b/.test(s) && Boolean(commercialAmount(s)))
      );
    }
    case "licensing":
      if (
        /\bno (?:third[- ]party|stock|licen[cs]es?)\b/.test(s) ||
        excluded.test(s)
      )
        return "none";
      return (
        /\b(?:royalty[- ]free|perpetual|exclusive|non[- ]exclusive|worldwide|commercial use (?:only|allowed|permitted)|personal use only|open source|included in (?:the )?(?:fee|price))\b/.test(
          s,
        ) ||
        (actor.test(s) &&
          /\b(?:buys?|purchases?|suppl\w*|provid\w*|obtains?|pays?|covers?|responsible|holds?|secures?|manages?|handles?|owns?)\b/.test(
            s,
          ))
      );
    case "handover":
      return (
        excluded.test(s) ||
        /\bno (?:handover|source files|deployment)\b/.test(s) ||
        (actor.test(s) &&
          /\b(?:provid\w*|suppl\w*|delivers?|deploys?|transfers?|sends?|hand[s ]|shares?|handles?|manages?|receives?|gets?|responsible|by)\b/.test(
            s,
          ) &&
          /\b(?:access|files?|credentials|deploy\w*|code|assets?|accounts?|repository|repo|domain|hosting|figma|documentation|keys?)\b/.test(
            s,
          ))
      );
    case "maintenance": {
      if (
        excluded.test(s) ||
        /\b(?:no|without) (?:ongoing |post[- ]launch )?(?:maintenance|support|aftercare|bug fixes)\b/.test(
          s,
        )
      )
        return "none";
      if (/\b(?:unlimited|lifetime|indefinite|forever)\b/.test(s))
        return "unlimited";
      const window = duration.exec(s);
      if (window) return period(window);
      return (
        /\b(?:separately|extra|separate (?:contract|retainer|fee)|hourly|as needed at)\b/.test(
          s,
        ) ||
        (money.test(s) && /\/|\b(?:per|monthly|annual|hourly)\b/.test(s)) ||
        (actor.test(s) &&
          /\b(?:responsible|handles?|manages?|takes over)\b/.test(s))
      );
    }
  }
}

export function hasTopic(s: string) {
  return Object.values(mentions).some((pattern) => pattern.test(s));
}

export function recognize(id: TermId, s: string, reply = false) {
  if (
    !reply &&
    !mentions[id].test(s) &&
    !(id === "payment" && /100% up[ -]?front/.test(s))
  )
    return null;
  if (reply && !mentions[id].test(s)) {
    // Bare amounts and durations inherit the question's topic. Explicit
    // payment terms belong to their own question, even if they use the same units.
    if (
      (id === "maintenance" || id === "cancellation") &&
      (mentions.deposit.test(s) ||
        /\b(?:net[: -]*\d+|invoices?|pay(?:ments?)?|budget|balance|total price)\b/.test(
          s,
        )) &&
      !(
        id === "cancellation" &&
        /\b(?:work|time|hours|expenses|incurred|completed|done|pro[- ]?rata|to date)\b/.test(
          s,
        )
      ) &&
      !/\b(?:refund\w*|forfeited|retained)\b/.test(s)
    )
      return { value: false };
    if (
      /^no[.!]?$/.test(s) &&
      (id === "maintenance" ||
        id === "revisions" ||
        id === "milestones" ||
        id === "licensing")
    )
      return { value: id === "revisions" ? "0" : "none" };
    if (
      id === "deposit" &&
      (mentions.cancellation.test(s) ||
        /\b(?:project|budget|total|refund|licen[cs]e|monthly|maintenance|balance)\b/.test(
          s,
        ))
    )
      return { value: false };
    if (
      id === "payment" &&
      /\b(?:deliver\w*|build|finish|complete|launch|ship)\b.*\b(?:within|in|by)\b/.test(
        s,
      )
    )
      return { value: false };
    if (
      id === "licensing" &&
      /\b(?:deposit|budget|invoice|maintenance|balance|cancellation)\b/.test(s)
    )
      return { value: false };
  }
  if (
    s.includes("?") ||
    /\d%?\s*(?:or|to|[-–])\s*\d|\bmay (?:own|transfer|pay|need|include|require|be)\b/.test(
      s,
    ) ||
    /\b(?:tbd|tbc|to be (?:decided|confirmed|determined|discussed|agreed|finali[sz]ed)|unknown|undecided|unclear|maybe|possibly|might|could|tentative\w*|proposed|negotiable|not sure|not yet|discuss|ideally|probably|preferred|prefer|unsure|pending|suggest\w*|to confirm|flexible|not decided|not agreed|not confirmed|don['’]t know|either \d|no idea|no clue|provisional|optional|perhaps|approx(?:imately)?|undetermined)\b/.test(
      s,
    )
  )
    return { value: false };
  if (
    id === "payment" &&
    new Set(s.match(/\bnet[ -]?\d+\b/g)?.map((term) => term.replace(/\D/g, "")))
      .size > 1
  )
    return { value: false };
  if ((id === "deposit" || id === "cancellation") && amountOptions.test(s))
    return { value: false };
  return { value: assess(id, s, reply) || false };
}
