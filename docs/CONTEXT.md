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

Backend novel integration — Waves 0→3 **complete**.

### Progress (2026-12-05)

- Wave 0 + 1a: `73569ba`
- Wave 1b: `4e0493c`
- Wave 2: `1468305`
- Wave 2b: `75042c8`
- Wave 3: `710b0d5` — labelled eval harness (`npm run eval`)
- Frontend/Vercel still deferred
- Gate: `npm test` + `npm run eval` + `npm run typecheck` + `npm run build`

### Active rules (recite)

1. Azure proposes; engine decides; user controls  
2. No independent Azure Confirmed  
3. Verbatim quotes + offsets; open conflicts block brief sections  
4. Azure questions must address open gaps  
5. Wave gate: test → docs → review → commit → push  

## Layout

- `src/core/` — pure analysis engine
- `src/server/` — API use-cases, Azure, privacy
- `src/app/` — UI shell (defer) + thin API routes
- `src/evals/` — labelled fixtures + harness
- `tests/core/` + `tests/evals/` — invariants

## Firewall safeguards

1. Exact evidence verification  
2. Semantic consistency  
3. Rules have final authority  
4. Uncertainty defaults to Unclear  
5. Confirmed-only brief (+ open conflicts stay TBC)  

## APIs

- `POST /api/analyze`
- `POST /api/compare`
- `POST /api/reply`
