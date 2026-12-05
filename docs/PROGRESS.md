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
| 3 | Labelled eval harness | Complete | (this push) |

## Wave 3 deliverables

- `src/evals/cases` — 8 labelled fixtures (clause split, negation, Azure hallucinated title, fabricated quote, conflicting deadlines, current-state, reply settle, drift add)
- `src/evals/assert.ts` + `run.ts` — precision-oriented checks (quote ⊆ source, claim status, conflicts, invented brief lines, reply/drift)
- `npm run eval` — runs `tests/evals/harness.test.ts`
- Gate: `npm test` and `npm run eval` both green

## Earlier waves (summary)

See git history `73569ba` … `75042c8` for Waves 0–2b deliverables (firewall, conflicts, drift/reply, coverage/audit).

## Test commands

```bash
npm test
npm run eval
npm run typecheck
npm run build
```
