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
| 2b | Coverage ledger, open-vocab, quote-repair, invention audit | Complete | (this push) |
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

## Wave 2 deliverables

- `scoreReadiness` — impact-weighted gap coverage → `not_ready` / `needs_clarification` / `ready_to_plan`
- `compareAnalyses` — claim-key drift (added/removed/changed/clarified/conflicted/unchanged) + readiness before/after
- `applyReply` — vague/empty/type-incompatible answers rejected; accepted answers re-analysed with `client_reply` provenance
- `chooseConflictSide` — `chosen_by_user` + `manual` provenance (not client evidence)
- APIs: `POST /api/compare`, `POST /api/reply`
- Tests: `tests/core/drift-reply-readiness.test.ts`

## Wave 2b deliverables

- `buildCoverageLedger` — meaningful unused client clauses; `analysis.coverage` + `meta.unused_clause_count`
- `extractOpenVocabCandidates` — coordinated include/with lists → exact-span feature candidates (`feature:open:*`)
- `repairFailedQuotes` — one bounded Azure retry for failed quotes only (12s); wired in analyze use-case
- `auditBriefInvention` — brief lines classified backed / partial / invented / contradictory / placeholder
- Zod: `coverage` + `invention_audit` on `analysisResultSchema`
- Tests: `tests/core/coverage-audit.test.ts` (edges: filler segments, known-feature skip, repair skip, invented line)

## Test commands

```bash
npm test
npm run typecheck
npm run build
```
