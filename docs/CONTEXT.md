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

- Wave 0 + 1a: `73569ba` (pushed)
- **Wave 1b COMPLETE:** first-class conflict ledger + gated Azure questions + multi-timeline extraction. Tests: 34 passing.
- **Next:** Wave 2 — `/api/compare` drift + `/api/reply` + readiness score.
- Frontend/Vercel deferred.

### Active rules (recite)

1. Azure proposes; engine decides; user controls  
2. No independent Azure Confirmed  
3. Verbatim quotes + offsets; open conflicts block brief sections  
4. Azure questions must address open gaps  
5. Wave gate: test → docs → review → commit → push  

## Target layout

- `src/core/` — pure analysis engine
- `src/server/` — API use-cases, Azure, privacy
- `src/app/` — UI shell (defer)
- `tests/core/` — invariants and edge cases

## Firewall safeguards

1. Exact evidence verification  
2. Semantic consistency  
3. Rules have final authority  
4. Uncertainty defaults to Unclear  
5. Confirmed-only brief (+ open conflicts stay TBC)  
