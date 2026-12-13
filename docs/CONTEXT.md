# Contributor map

[Quick start](../README.md#run-locally) · [System design](ARCHITECTURE_HYBRID.md) · [Checks](PROGRESS.md)

A change usually starts in one of three places. The browser owns intake and draft state. The server owns provider calls and HTTP validation. The core owns decisions about evidence and scope.

## Find the owner

| Change | Entry points | Regression checks |
| --- | --- | --- |
| File types, extraction or progress | [Intake](../src/components/SourceIntake.tsx), [readers](../src/lib/intake), [worker preparation](../scripts/prepare-intake.mjs) | [DOCX](../tests/intake/docx.test.ts), [browser import](../scripts/verify-intake.mjs) |
| Source order, OCR confidence or supersession | [Sources](../src/core/evidence/sources.ts), [reconciliation](../src/core/evidence/reconcile.ts), [source viewer](../src/components/workspace/SourcePages.tsx) | [Evidence](../tests/intake/evidence.test.ts), [cross-source cases](../tests/intake/integrated.test.ts) |
| Candidate extraction or verification | [Rules](../src/core/rules), [merge](../src/core/merge), [analysis](../src/core/pipeline/analyze.ts) | [Verification tests](../tests/core/firewall.test.ts), [labelled examples](../src/evals/cases/index.ts) |
| Business terms, priority or wording | [Recognition](../src/core/commercial/recognize.ts), [evaluation](../src/core/commercial/evaluate.ts), [question catalogue](../src/core/commercial/terms.ts), [radar](../src/components/workspace/CommercialRadar.tsx) | [Commercial tests](../tests/commercial), [browser review](../scripts/verify-commercial.mjs) |
| Provider or preview | [Adapters](../src/server/providers), [stream](../src/server/usecases/analyze-stream.ts), [client](../src/lib/analyze-stream-client.ts) | [Stream parity](../tests/usecases/analyze-json-stream-parity.test.ts), [safe preview](../tests/usecases/analyze-stream-partial-safe.test.ts) |
| Clarifications and replies | [Priority plan](../src/core/clarification/optimize.ts), [dependencies](../src/core/dependencies/graph.ts), [reply handling](../src/core/reply/apply.ts) | [Replies and readiness](../tests/core/drift-reply-readiness.test.ts), [Resolve](../tests/core/resolve-quality.test.ts) |
| Brief and delivery | [Sections](../src/core/artifacts/brief.ts), [acceptance](../src/core/acceptance/build.ts), [tasks](../src/core/work-pack/build.ts), [exports](../src/server/usecases/export.ts) | [Document](../tests/core/export-document.test.ts), [downloads](../tests/usecases/export.test.ts) |
| Scope changes | [Canonical scope](../src/core/snapshot/canonicalize.ts), [comparison](../src/server/usecases/compare.ts), [impact](../src/core/impact/analyze.ts) | [Snapshot](../tests/core/snapshot-canonicalize.test.ts), [provider fallback](../tests/usecases/compare-provider.test.ts) |
| Navigation, storage or draft resets | [Stages](../src/lib/stages.ts), [store](../src/components/workspace/WorkspaceStore.tsx), [reducer](../src/components/workspace/workspace-state.ts), [storage](../src/lib/storage.ts) | [Workspace](../tests/workspace), [draft migration](../tests/lib/storage.test.ts) |
| Website links and browser projects | [Navigation](../src/components/ProjectLinks.tsx), [projects route](../src/app/projects/page.tsx), [IndexedDB](../src/lib/browser-projects.ts) | [Desktop and mobile checks](../scripts/verify-navigation.mjs) |
| Private projects | [Clerk routing](../src/proxy.ts), [library and controls](../src/components/projects), [save validation](../src/server/projects/validate.ts), [storage](../src/server/projects/store.ts) | [Ownership and evidence](../tests/projects/projects.test.ts), [authenticated browser](../scripts/verify-projects.mjs) |
| Assistant access | [SDK server](../src/mcp/server.ts), [shared tool outputs](../src/mcp/tools.ts), [token bridge](../src/app/api/mcp/context/route.ts) | [SDK client](../scripts/verify-mcp.mjs), [developer guide](../developer/index.mdx) |
| Visual feedback and motion | [Landing](../src/components/landing), [feedback control](../src/components/FeedbackButton.tsx), [styles](../src/app/styles) | [Interaction checks](../tests/workspace/interaction.test.ts), [motion guide](MOTION_THESIS.md) |

## Review a change

- When changing the result shape, follow it through [schemas](../src/core/domain/schemas.ts), [API routes](../src/app/api), saved drafts and downloads. A previous draft can outlive a deployment.
- For a new extraction rule, include one positive example and a nearby counterexample. Check the source slice, status and downstream brief. Test repeated wording and negation across page boundaries.
- For a new commercial decision, check the question order, source label and response after reload. A commercial-only reply must leave the project ledger and fingerprint unchanged.
- For a project or tool change, exercise both a second account and a stale tab. Confirm that a revoked token stops working, that edits stay private and that comparisons leave saved scope unchanged.
- For a UI change, verify the same action by keyboard and on a narrow screen. Confirm that returning from evidence restores context and that a cancelled action leaves the draft intact.
