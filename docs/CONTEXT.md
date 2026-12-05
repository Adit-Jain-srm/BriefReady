# BriefReady — session context (compaction-safe)

## Critical rules

1. Azure proposes. Verification engine decides. User keeps final control.
2. Azure must never independently establish Confirmed.
3. Confirmed / Unclear / Excluded need a verbatim `source_quote` plus validated offsets. Missing has an empty quote.
4. Confirmed-only brief; unresolved stays `To be confirmed`.
5. Submission plan v2.1 active: stage rail UI + R3 + extras + Vercel + export.
6. Do not advertise third-party repo study in product docs or README.
7. Self-review before presenting; prove with tests.
8. Per wave: tests + edge cases → update docs/CONTEXT/PROGRESS → self-review → atomic commit + push → only then next wave.

## Active plan

`.cursor/plans/submission_ready_briefready_7d13d8e9.plan.md` (v2.1)

### Progress (2026-12-05)

- Backend Waves 0–3 complete (see PROGRESS)
- **F0** — PRODUCT/DESIGN/MOTION_THESIS, ESLint ignore Reference, draft v2 + v1 migration
- **F1** — `/app` WorkspaceStore + Analyse→Protect→Resolve→Brief; compare/reply wired; impact on compare
- Core modules ready: impact, snapshot, graph, clarify, acceptance, work-pack, compose, export
- Next: F2 landing, X/R3 UI surfaces, export API, providers, Vercel, F6

## Layout

- `src/core/` — pure analysis engine
- `src/server/` — API use-cases, Azure, privacy
- `src/app/` — UI + thin API routes
- `src/evals/` — labelled fixtures + harness
- `PRODUCT.md` / `DESIGN.md` / `docs/MOTION_THESIS.md` — product registers + motion lock

## Stage rail

Analyse → Protect → Resolve → Brief (`/app?stage=`)

## Firewall

1. Exact evidence verification
2. Semantic consistency
3. Rules have final authority
4. Uncertainty defaults to Unclear
5. Confirmed-only brief (open conflicts stay TBC)

## APIs

- `POST /api/analyze`
- `POST /api/compare`
- `POST /api/reply`
