# BriefReady Hybrid Architecture (Round 2)

**Architecture principle:** Azure proposes. The verification engine decides. The user retains final control.

Azure OpenAI may propose requirements, categories, explanations and clarification questions. It must **never independently establish a requirement as Confirmed**.

## Locked safeguards (2026-12-05)

1. **Exact evidence verification** — Every Confirmed or Unclear item must have a `source_quote` that exists verbatim in the original request, with validated character offsets.
2. **Semantic consistency** — A matching quote alone is insufficient. Check negations, contradictions, hedging and context before accepting the classification.
3. **Rules have final authority** — Deterministic rules override Azure's classifications, particularly for Missing, Unclear and explicitly excluded requirements.
4. **Uncertainty defaults to Unclear** — When evidence is insufficient or interpretation is ambiguous, never promote a claim to Confirmed.
5. **Confirmed-only brief** — Only verified Confirmed requirements enter confirmed deliverables. Everything unresolved remains `To be confirmed`.

### Implementation map (shipped skeleton)

| Safeguard | Code |
|---|---|
| Exact evidence + offsets | `src/lib/engine/verify-quote.ts` |
| Semantic checks | `src/lib/engine/semantic.ts` |
| Rules override Azure | `src/lib/engine/merge.ts` |
| Uncertainty → Unclear | `merge.ts` + `semantic.ts` (Azure Confirmed demoted unless rules corroborate) |
| Confirmed-only brief | `src/lib/engine/brief.ts` |
| Azure proposer only | `src/lib/ai/*` + `src/app/api/analyze/route.ts` |
| Orchestration | `src/lib/engine/analyze.ts` |
| Invariant tests | `src/lib/engine/__tests__/firewall.test.ts` |

---

## Pipeline

```
Paste request
  → validate (Zod: non-empty, max length)
  → optional PII redact (placeholders)
  → PARALLEL:
       A) Azure OpenAI structured candidates
       B) Deterministic regex / dictionary extractors
  → merge candidates
  → quote-or-drop verifier (exact substring + offsets)
  → vague-word split (Confirmed noun / Unclear modifier)
  → negation + conflict ledger
  → Missing categories from fixed Scope Gap Radar
  → artefacts:
       ledger | gap radar | questions | brief | checklist
  → restore PII for display
  → localStorage draft
```

If Azure times out / errors → path B only, UI labels `"Rules-only analysis"`.

---

## Stack

| Layer | Choice |
|---|---|
| App | Next.js (App Router) + TypeScript |
| UI | Tailwind + shadcn/ui · monochrome |
| Validation | Zod |
| AI | Azure OpenAI Chat Completions · structured JSON |
| Engine | `src/lib/engine/*` pure functions |
| Diff | Requirement-level compare + text diff |
| Persist | `localStorage` |
| Deploy | Vercel |
| Tests | Vitest (engine invariants) · Playwright smoke |

---

## Module map (target)

```
src/
  app/
    page.tsx                 # Capture + Analyse entry
    review/page.tsx          # Ledger + evidence
    brief/page.tsx           # Editable brief + checklist
    questions/page.tsx       # Prioritised questions
    compare/page.tsx         # Scope Drift (P1)
    api/analyze/route.ts     # Azure + engine orchestration
    api/compare/route.ts
  lib/
    engine/
      types.ts
      verify-quote.ts        # quote-or-drop + offsets
      extract-rules.ts       # deterministic extractors
      vague.ts
      negation.ts
      conflicts.ts
      missing.ts             # Scope Gap Radar categories
      merge.ts               # rules override AI
      brief.ts
      questions.ts
      drift.ts
    ai/
      azure.ts               # client, timeout, retry once
      prompt.ts
      schema.ts              # Zod for model JSON
    privacy/
      redact.ts
    storage.ts
    schemas.ts               # shared Zod domain models
```

---

## Status rules

| Status | Rule |
|---|---|
| Confirmed | Verified quote ⊆ source AND claim is concrete AND not hedged/conflicting AND not vague-dependent |
| Unclear | Verified quote but ambiguous / hedged / conflict / subjective modifier |
| Missing | Category or required slot never mentioned — **no fabricated quote** |
| Excluded | Local negation with verified quote (first-class, Confirmed polarity=exclude) |

**Provenance labels:** `rules` | `azure` | `azure+verified` | `manual`  
Manual edits lose original quote unless user re-links evidence.

---

## Scope Gap Radar categories (fixed)

Aligned to product direction + Chxhat 11:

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

## Assumption Firewall (pseudocode)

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
- Inventing pages/budgets/dates not in source  
- Sending unredacted PII  
- Navigating away / emailing client  

Env (Vercel):

```
AZURE_OPENAI_ENDPOINT=
AZURE_OPENAI_API_KEY=
AZURE_OPENAI_DEPLOYMENT=
AZURE_OPENAI_API_VERSION=
```

Never expose keys to the client. All Azure calls via Route Handlers.

---

## Landing vs workspace motion

- **Landing:** award-page-motion thesis (clarity from fog); monochrome; one Analyse ceremony.  
- **Workspace:** no scroll film; focus evidence, edit, copy; `prefers-reduced-motion` respected everywhere.
