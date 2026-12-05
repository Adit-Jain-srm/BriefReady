# BriefReady hybrid architecture (Round 2)

Azure proposes. The verification engine decides. The user keeps final control.

Azure OpenAI may propose requirements, categories, explanations, and clarification questions. It must never independently establish Confirmed.

## Locked safeguards (2026-12-05)

1. Exact evidence verification: every Confirmed or Unclear item needs a `source_quote` that exists verbatim in the original request, with validated character offsets.
2. Semantic consistency: a matching quote is not enough. Check negations, contradictions, hedging, and context before accepting the classification.
3. Rules have final authority: deterministic rules override Azure for Missing, Unclear, and explicitly excluded requirements.
4. Uncertainty defaults to Unclear: when evidence is thin or interpretation is ambiguous, do not promote to Confirmed.
5. Confirmed-only brief: only verified Confirmed requirements enter confirmed deliverables. Everything unresolved stays `To be confirmed`.

### Implementation map (current)

| Safeguard | Code |
|---|---|
| Exact evidence + offsets | `src/core/evidence/verify-quote.ts` |
| Semantic checks | `src/core/semantic/` |
| Rules override Azure | `src/core/merge/` |
| Uncertainty → Unclear | merge + semantic (Azure Confirmed demoted unless rules corroborate) |
| Confirmed-only brief | `src/core/artifacts/brief.ts` |
| Azure proposer only | `src/server/providers/azure` + `src/app/api/analyze` |
| Orchestration | `src/core/pipeline/analyze.ts` |
| Drift / reply / readiness | `src/core/drift`, `src/core/reply`, `src/core/readiness` |
| Source coverage ledger | `src/core/coverage/ledger.ts` |
| Open-vocab rules fallback | `src/core/rules/open-vocab.ts` |
| Quote-repair retry | `src/server/providers/azure/quote-repair.ts` |
| Brief invention audit | `src/core/artifacts/invention-audit.ts` |
| Invariant tests | `tests/core/*.test.ts` |

---

## Pipeline

```
Paste request
  → validate (Zod: non-empty, max length)
  → optional PII redact (placeholders)
  → Azure OpenAI structured candidates (optional)
  → deterministic regex / dictionary extractors (always)
  → restore PII into Azure titles/explanations before merge
  → merge candidates
  → quote-or-drop verifier (exact substring + offsets)
  → vague-word split (Confirmed noun / Unclear modifier)
  → negation + conflict ledger
  → Missing categories from fixed Scope Gap Radar
  → artefacts: ledger | gap radar | questions | brief | checklist | readiness | coverage | invention audit
  → restore PII for display
  → localStorage draft
```

Rules extract currently runs inside `analyzeRequest` after the Azure call returns. If Azure times out or errors, the UI path is rules-only analysis.

---

## Stack

| Layer | Choice |
|---|---|
| App | Next.js (App Router) + TypeScript |
| UI | Tailwind + shadcn/ui · monochrome |
| Validation | Zod |
| AI | Azure OpenAI Chat Completions · structured JSON |
| Engine | `src/core/*` pure functions |
| Diff | Requirement-level compare |
| Persist | `localStorage` |
| Deploy | Vercel (deferred this phase) |
| Tests | Vitest (engine invariants + evals) |

---

## Module map (current)

```
src/
  app/
    api/analyze/route.ts     # Azure + engine orchestration
    api/compare/route.ts     # Scope drift (rules-only both sides)
    api/reply/route.ts       # Quote-verified reply + conflict choice
  core/                      # Pure engine (no Next/React)
    domain/                  # Zod schemas + types
    evidence/                # quote-or-drop + offsets
    rules/                   # extractors, vague, lexicon
    semantic/                # entailment, intent, injection
    conflicts/               # first-class conflict ledger
    merge/                   # rules override Azure
    artifacts/               # brief, checklist, questions
    drift/                   # claim-key compare
    reply/                   # answer validation + re-analysis
    readiness/               # impact-weighted gap score
    coverage/                # unused meaningful clauses
    pipeline/analyze.ts
  server/
    providers/azure/         # client, timeout, quote-repair, Zod proposal
    privacy/redact.ts
    usecases/                # analyze | compare | reply
  evals/
    cases/                   # labelled adversarial fixtures
    assert.ts / run.ts       # harness (`npm run eval`)
tests/core/                  # firewall + wave invariants
tests/evals/                 # harness green-gate
tests/api/                   # use-case contracts
```

---

## Status rules

| Status | Rule |
|---|---|
| Confirmed | Verified quote ⊆ source AND claim is concrete AND not hedged/conflicting AND not vague-dependent |
| Unclear | Verified quote but ambiguous / hedged / conflict / subjective modifier |
| Missing | Category or required slot never mentioned — no fabricated quote |
| Excluded | Local negation with verified quote (first-class, Confirmed polarity=exclude) |

Provenance labels: `rules` | `azure` | `azure+verified` | `manual` | `client_reply`

Manual / user-chosen conflict sides are not client evidence. Reply-accepted claims re-verify against the follow-up corpus.

---

## Scope Gap Radar categories (fixed)

Aligned to product direction (Chxhat-style 11 categories):

1. Deliverables and pages
2. Features and functionality
3. Timeline and deadlines
4. Content and assets
5. Responsibilities
6. Technical constraints
7. Budget
8. Acceptance criteria / definition of done
9. Design / brand direction
10. Audience
11. Hosting / maintenance (optional Round 2 if time)

---

## Assumption firewall (pseudocode)

```
for candidate in rules ∪ azure:
  if status in {confirmed, unclear}:
    if !exactSubstring(source, candidate.quote):
      drop or demote to audit-only
      continue
    attach start/end offsets
  if azure says confirmed and rules say unclear|missing|excluded:
    keep rules status
  if vagueModifier attached to concrete entity:
    emit Confirmed(entity) + Unclear(modifier)
    emit Missing(entity.requiredSlots − filled)
```

---

## Azure usage policy

Allowed:

- Propose `{ title, category, status?, source_quote, missing_details?, reason }`
- Rephrase clarification questions (must map to unresolved ledger IDs)
- Suggest Proposed acceptance criteria (Round 3; labelled Proposed)

Forbidden:

- Confirmed without verified quote
- Inventing pages, budgets, or dates not in source
- Sending unredacted PII
- Navigating away / emailing the client

Env:

```
AZURE_OPENAI_ENDPOINT=
AZURE_OPENAI_API_KEY=
AZURE_OPENAI_DEPLOYMENT=
AZURE_OPENAI_API_VERSION=
```

Never expose keys to the client. All Azure calls go through route handlers.

---

## Landing vs workspace motion

- Landing: short monochrome motion; one Analyse action. Clarity-from-fog metaphor is fine here.
- Workspace: no scroll film. Focus on evidence, edit, and copy. Respect `prefers-reduced-motion`.
