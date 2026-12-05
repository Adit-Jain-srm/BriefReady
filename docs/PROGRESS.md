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
| 1b | First-class conflict ledger + gated Azure questions + multi-match timelines | Complete | pending push |
| 2 | Drift + reply APIs + readiness | Pending | — |
| 2b | Coverage ledger, open-vocab, quote-repair, invention audit | Pending | — |
| 3 | Labelled eval harness | Pending | — |

## Wave 0 deliverables

- Layout: `src/core/**`, `src/server/**`, `tests/core/**`
- `analysisResultSchema` validation at use-case boundary
- Rules Confirmed no longer demoted by Azure-held Unclear
- Conflict families keyed by canonical field (`timeline`, `budget`, `pages`)
- `restorePiiDeep` before merge verification

## Wave 1a deliverables

- Whole-word quote matching; ambiguous short repeats rejected
- Claim entailment guard (tech/budget/date invention)
- Injection phrase mask + collision-safe Azure delimiters
- Intent: `current_state` / `preference` / `exclusion` / etc.

## Wave 1b deliverables

- `Conflict` objects with dual evidence sides + `open | chosen_by_user | confirmed_by_client`
- Open conflicts force related brief sections to `To be confirmed`
- P1 questions generated from open conflicts
- Azure questions dropped unless they address an open Missing/Unclear/Conflict category
- Timeline extractor matches all `by <date>` occurrences (not only the first)

## Test commands

```bash
npm test
npm run typecheck
npm run build
```
