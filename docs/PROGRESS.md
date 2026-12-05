# BriefReady Progress

## Process (mandatory per wave)

1. Implement wave  
2. Unit + edge-case tests  
3. Update `docs/CONTEXT.md` + this file  
4. Self-review  
5. Atomic git commit + push  
6. Only then start the next wave  

## Wave status

| Wave | Scope | Status | Commit |
|---|---|---|---|
| 0 | `src/core` + `src/server` restructure, Zod result schema, merge/conflict harden, PII restore, thin analyze API | Complete | `73569ba` |
| 1a | Evidence identity, entailment, injection quarantine, intent ontology | Complete | `73569ba` |
| 1b | First-class conflict ledger + gated Azure questions + multi-match timelines | Complete | `4e0493c` |
| 2 | Drift + reply APIs + readiness | Complete | `1468305` |
| 2b | Coverage ledger, open-vocab, quote-repair, invention audit | Complete | `75042c8` |
| 3 | Labelled eval harness | Complete | `710b0d5` |

## Wave 3 deliverables

- `src/evals/cases` — 8 labelled fixtures (clause split, negation, Azure hallucinated title, fabricated quote, conflicting deadlines, current-state, reply settle, drift add)
- `src/evals/assert.ts` + `run.ts` — precision-oriented checks (quote ⊆ source, claim status, conflicts, invented brief lines, reply/drift)
- `npm run eval` — runs `tests/evals/harness.test.ts`
- Gate: `npm test` and `npm run eval` both green

## Earlier waves (summary)

See git history `73569ba` … `75042c8` for Waves 0–2b deliverables (firewall, conflicts, drift/reply, coverage/audit).

## Post-wave self-review (plan audit)

Against `.cursor/plans/backend_novel_integration_28f46f03.plan.md` — closed gaps:

- `readiness` now on every `AnalysisResult` (pipeline Wave 1 / item 11)
- Confirmed checklist limited to deliverable/feature/pages (not timeline/budget)
- Compare + reply responses Zod-validated at use-case boundary
- `tests/api/routes.test.ts` route/use-case contracts added
- Current-state eval strengthened (no Confirmed WordPress/blog from "already have")

Accepted deviations (not defects):

- Routes live under `src/app/api/*` (Next thin adapters) rather than `src/server/api/*`
- Temporary `@/lib/engine` re-export retained for UI compatibility
- Rules extract runs inside `analyzeRequest` after Azure returns (sequential, not parallel) — correctness OK, latency optimization deferred

## Test commands

```bash
npm test
npm run eval
npm run typecheck
npm run build
```
