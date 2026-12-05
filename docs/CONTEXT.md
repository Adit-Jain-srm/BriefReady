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

- Wave 0 + 1a: `73569ba`
- Wave 1b: `4e0493c`
- Wave 2: `1468305` — drift + reply + readiness
- Wave 2b: coverage ledger + open-vocab + quote-repair + invention audit — see PROGRESS after push
- **Next:** Wave 3 — labelled eval fixtures + `npm run eval`
- Frontend/Vercel deferred
- Tests: 54 passing

### Active rules (recite)

1. Azure proposes; engine decides; user controls  
2. No independent Azure Confirmed  
3. Verbatim quotes + offsets; open conflicts block brief sections  
4. Azure questions must address open gaps  
5. Wave gate: test → docs → review → commit → push  

## Target layout

- `src/core/` — pure analysis engine
- `src/server/` — API use-cases, Azure, privacy
- `src/app/` — UI shell (defer) + thin API routes
- `tests/core/` — invariants and edge cases
- `src/evals/` — Wave 3 labelled harness (next)

## Firewall safeguards

1. Exact evidence verification  
2. Semantic consistency  
3. Rules have final authority  
4. Uncertainty defaults to Unclear  
5. Confirmed-only brief (+ open conflicts stay TBC)  

## Wave 2 APIs

- `POST /api/compare` — `{ baseline, revised }` → drift report + both analyses (rules-only)
- `POST /api/reply` — `{ analysis, answers?, reply_text?, choose_conflict? }` → reconciled analysis

## Wave 2b result fields

- `coverage` — meaningful unused clauses
- `invention_audit` — brief lines: backed / partial / invented / contradictory / placeholder
- `meta.quote_repair_*` — bounded Azure quote-repair stats
