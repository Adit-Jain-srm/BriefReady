# BriefReady — Session Context (compaction-safe)

## Critical rules (always re-read)

1. **Azure proposes. Verification engine decides. User retains final control.**
2. Azure must never independently establish Confirmed.
3. Confirmed/Unclear/Excluded require verbatim `source_quote` + validated offsets; Missing has empty quote.
4. Confirmed-only brief; unresolved = `To be confirmed`.
5. **Backend first** this phase: no frontend polish, no Vercel deploy work.
6. Do not advertise third-party repo study in product docs/README.
7. Self-review before presenting; prove with tests.
8. **Per wave:** tests + edge cases → update docs/CONTEXT/PROGRESS → self-review → atomic commit + push → only then next wave.

## Active plan

Backend novel integration — Waves 0→3.

### Progress (2026-12-05)

- **Wave 0 + 1a CLOSED** — restructure, harden, evidence identity, entailment, injection, intent. Tests: 30 passing.
- **Next wave:** 1b First-class conflict ledger + gated Azure questions.
- Frontend/Vercel deferred.

### Active rules (recite)

1. Azure proposes; engine decides; user controls  
2. No independent Azure Confirmed  
3. Verbatim quotes + offsets for Confirmed/Unclear/Excluded  
4. Backend-only this phase  
5. Wave gate: test → docs → review → commit → push  

## Target layout

- `src/core/` — pure analysis engine (no Next/React)
- `src/server/` — API use-cases, Azure provider, privacy
- `src/app/` — UI shell (defer changes)
- `tests/core/` — invariants and edge cases

## Firewall safeguards

1. Exact evidence verification  
2. Semantic consistency (negation, hedge, conflict, context)  
3. Rules have final authority  
4. Uncertainty defaults to Unclear  
5. Confirmed-only brief  
