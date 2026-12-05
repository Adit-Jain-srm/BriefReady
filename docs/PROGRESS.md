# BriefReady progress

## Process (per wave)

1. Implement wave
2. Unit + edge-case tests
3. Update `docs/CONTEXT.md` + this file
4. Self-review
5. Atomic git commit + push
6. Only then start the next wave

## Submission plan v2.1

| Wave | Scope | Status | Commit |
|---|---|---|---|
| F0 | PRODUCT/DESIGN/MOTION_THESIS, draft v2 | Complete | `11124c4` |
| F1 + core R3/X packages | Stage rail + impact/graph/etc core | Complete | `5e7a5e0` |
| F2–F6 / remaining UI + APIs + Vercel | Landing, export, providers, recovery, UI wire, deploy | Complete | `7f2cb37` |
| Verification pass | Bugbot + plan-gap fixes (impact route, acceptance, ceremony, export, crypto split) | In progress | — |

## Backend wave status (complete)

| Wave | Scope | Status | Commit |
|---|---|---|---|
| 0 | `src/core` + `src/server` restructure, Zod result schema, merge/conflict harden, PII restore, thin analyze API | Complete | `73569ba` |
| 1a | Evidence identity, entailment, injection quarantine, intent ontology | Complete | `73569ba` |
| 1b | First-class conflict ledger + gated Azure questions + multi-match timelines | Complete | `4e0493c` |
| 2 | Drift + reply APIs + readiness | Complete | `1468305` |
| 2b | Coverage ledger, open-vocab, quote-repair, invention audit | Complete | `75042c8` |
| 3 | Labelled eval harness | Complete | `710b0d5` |
| — | Plan self-review remediations | Complete | `6ef76f4` |

## Wave 3 deliverables

- `src/evals/cases`: 8 labelled fixtures (clause split, negation, Azure hallucinated title, fabricated quote, conflicting deadlines, current-state, reply settle, drift add)
- `src/evals/assert.ts` + `run.ts`: checks for quote ⊆ source, claim status, conflicts, invented brief lines, reply/drift
- `npm run eval` runs `tests/evals/harness.test.ts`
- Gate: `npm test` and `npm run eval` both green

## Earlier waves

See git history `73569ba` … `75042c8` for Waves 0–2b (firewall, conflicts, drift/reply, coverage/audit).

## Post-wave plan audit (`6ef76f4`)

Closed against `.cursor/plans/backend_novel_integration_28f46f03.plan.md`:

- `readiness` on every `AnalysisResult`
- Confirmed checklist limited to deliverable / feature / pages
- Compare + reply responses Zod-validated at the use-case boundary
- `tests/api/routes.test.ts` added
- Current-state eval rejects Confirmed WordPress/blog from "already have"

Accepted deviations:

- Routes under `src/app/api/*` (Next thin adapters), not `src/server/api/*`
- Temporary `@/lib/engine` re-export kept for UI
- Rules extract runs inside `analyzeRequest` after Azure returns (sequential). Correctness is fine; parallel latency is deferred.

## Test commands

```bash
npm test
npm run eval
npm run typecheck
npm run build
```
