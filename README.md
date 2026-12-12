# BriefReady

**From vague requests to verified expectations.**

Project scope clarification for freelancers and small teams. Add a client message, proposal or screenshot to find requirements, resolve conflicting instructions and prepare an evidence-linked brief. Assumptions never become Confirmed without verbatim source evidence.

```
Azure proposes → verification engine decides → user retains final control
```

---

## Architecture

```mermaid
flowchart LR
  UI["Next.js UI"] --> API["Route handlers"]
  API --> UC["server/usecases"]
  UC --> PRIV["PII redact / restore"]
  UC --> AZ["Azure OpenAI<br/>proposer"]
  UC --> CORE["src/core<br/>pure engine"]
  AZ --> CORE
  CORE --> OUT["Ledger · gaps · conflicts<br/>questions · brief · readiness"]
  EVAL["evals + Vitest"] -.-> CORE
```

| Layer | Responsibility |
|---|---|
| `src/app` | UI shell + thin `POST` adapters |
| `src/server` | Use-cases, Azure transport, privacy |
| `src/core` | Deterministic analysis (no Next/React) |
| `src/evals` | Labelled adversarial fixtures |
| `tests/` | Firewall, API contracts, eval gate |

---

## Working with multiple sources

Choose **Add files** on the landing page or in **Analyse**. You can combine pasted text with up to eight PDF, DOCX, PNG, JPEG or WebP files. Open a file to inspect the text before analysing. Place files in chronological order with **Move earlier**. Pasted text appears first.

- The browser extracts text with PDF.js and reads the main document in DOCX archives. Page numbers in Word follow explicit or saved layout breaks. A document without breaks appears as one continuous page.
- English OCR runs locally for screenshots and scanned PDF pages. Check the extracted wording, especially amounts and dates. A confidence score below 65 keeps OCR claims unclear. On a mixed PDF page, the scanned region and the selectable text are assessed separately. OCR reads text, so purely visual designs need a description.
- Original files stay on the device. BriefReady sends extracted text and source metadata to the analysis API. The configured proposal provider receives redacted text. The browser saves the draft with extracted passages. **Clear** removes it.
- Limits are 12 MB per file, 60 pages and 60,000 characters combined, including up to 20,000 pasted characters. The app reports unreadable pages and oversized inputs.

Select a ledger row to open its highlighted passage. **Matching excerpts** switches among supporting sources. **Browse all sources** shows the complete extracted pages. Open **Resolve** to compare contradictory excerpts.

For example, if the PDF says “Budget $5,000” and the screenshot says “Budget $7,500”, the two figures stay unclear. “Revised budget $7,500” supersedes the earlier figure. Mark **Revision of earlier sources** when a document explicitly replaces prior decisions. An ordinary later attachment has no automatic priority. Superseded entries remain available for review and appear in the evidence appendix. They do not enter confirmed scope or its fingerprint.

Answer a conflict in **Resolve** with a specific statement such as “Launch by June 20.” The decision applies to the disputed item and keeps the earlier evidence available. **Protect** uses the reviewed file ledger while the baseline is unchanged. Confirming adoption of a new text version replaces the attached sources and resets the snapshot and answers.

The development and production build scripts prepare local worker assets in `public/intake/`. Use `npm run dev` or `npm run build` so these assets are present.

### Verify the intake workflow

Run `npm run build` and then `npm run verify:intake`. The check starts a local production server on port 4193 and uses installed Chrome. Set `CHROME_PATH` to use another Chromium executable. The default run uses the rules engine at desktop and phone viewport sizes. To exercise the configured model, run `npm run verify:intake -- --live`. This sends synthetic request text to the configured provider, may incur usage charges and fails if the provider falls back to rules.

The browser imports a two-page proposal, a two-page Word document, a screenshot and two PDF pages with selectable headers and scans. It checks page and quote offsets, opens each contact-form citation, reloads the draft, inspects disagreements, reads all three exported formats and verifies the scope fingerprint. It then applies a deposit and deadline together, reloads again and checks that the unrelated dashboard dispute stays open. The rules-only run also checks cancellation and adoption of a replacement draft in Protect. Inspect the synthetic inputs, ledger, screenshots, downloads and signed scope in `test-results/intake/`. These files are ignored by Git.

Run `npm test -- tests/intake` for edge cases including a line-wrapped negation, ambiguous revisions, malformed Word documents, low OCR confidence and replies.

## Commercial safeguards and agreement readiness

After analysis, select a term in the **Commercial risk radar**. Each term shows the available wording, source, potential impact and a question when a decision remains open. The review covers payment timing, deposits, milestones, revision limits, IP ownership, licensing, cancellation, handover and ongoing maintenance.

- **Missing** means no relevant wording was found. **Unclear** covers partial, tentative or low-confidence evidence. **Conflict** flags incompatible values such as two deposit percentages.
- **Review** calls attention to explicit exposure, including no deposit or unlimited revisions. A specific client answer can confirm the decision while keeping the caution visible.
- **Stated** means the rules found a concrete decision. Check the original wording before relying on it. This tool cannot establish agreement or legal enforceability.

P1 questions come first. Conflicts and explicit exposure take precedence within that group. Project context raises priorities, for example when stock assets make licensing especially relevant. Choose **Answer in Resolve** to record a decision. Short answers such as “Two rounds” stay attached to their question. **Copy commercial questions** copies all open questions in order. **Compose client message** includes up to three commercial questions alongside the project questions, with a checkbox to omit the commercial questions.

The copied brief and all three downloads include a separate commercial review. Commercial answers leave project readiness, the delivery plan and the confirmed-scope fingerprint unchanged. Reports are derived from saved evidence when drafts reopen. Detection uses English rules, so unusual wording and complex exceptions may need manual review.

Run `npm test -- tests/commercial` for the decision rules and workflow checks. After `npm run build`, run `npm run verify:commercial` with Chrome installed. The desktop and mobile checks exercise a conflicting deposit, partial answers, reloading, message composition and all three downloads. Screenshots and parsed downloads are under `test-results/commercial/`. The optional `-- --live` flag sends a synthetic request to the configured provider and may incur usage charges.

## Analysis pipeline

```mermaid
flowchart TD
  IN["Client request"] --> VAL["Zod validate"]
  VAL --> RED["PII redact for Azure"]
  RED --> AZ["Azure candidates<br/>optional + quote-repair"]
  RED --> RULES["Rules extractors<br/>lexicon + open-vocab"]
  AZ --> REST["Restore PII into proposal"]
  REST --> MERGE["Merge + firewall"]
  RULES --> MERGE
  MERGE --> EV["Quote-or-drop · offsets<br/>entailment · injection mask"]
  EV --> SEM["Semantic · intent · negation"]
  SEM --> CF["Conflict ledger"]
  CF --> ART["Gaps · questions · brief<br/>checklist · readiness"]
  ART --> AUD["Coverage ledger<br/>invention audit"]
  AUD --> RES["AnalysisResult"]
```

If Azure is missing, times out, or fails: **rules-only** path still returns a full result.

**Streaming:** the workspace Analyse stage calls `/api/analyze/stream`. A rules-preview ledger is emitted before the LLM returns; JSON `/api/analyze` shares the same pipeline (sync consumer of the stream generator). Optional soft SFX is opt-in in the Analyse UI.

### Firewall

| Rule | Effect |
|---|---|
| Exact evidence | Confirmed / Unclear / Excluded require verbatim `source_quote` + offsets |
| Entailment | Stolen quotes with invented titles demote or drop |
| Rules authority | Rules override Azure on Missing / Unclear / Excluded |
| Uncertainty | Ambiguous evidence stays Unclear — never auto-Confirmed |
| Confirmed-only brief | Open conflicts and unresolved fields stay `To be confirmed` |

---

## Product surfaces

| Route | Role |
|---|---|
| `/` | Interactive sample, workflow tour and request form |
| `/app?stage=` | Product workspace: Analyse → Resolve → Brief → Protect |

See `PRODUCT.md`, `DESIGN.md`, and `docs/JUDGE_WALKTHROUGH.md`.

## API

| Route | Purpose |
|---|---|
| `POST /api/analyze` | Full hybrid analysis (`recover?: boolean`) — JSON |
| `POST /api/analyze/stream` | Same pipeline as SSE (`event: stage|partial|result|error`) — UI uses this for progressive ledger |
| `POST /api/compare` | Scope drift + impact report |
| `POST /api/reply` | Quote-verified answer apply + conflict choice |
| `POST /api/compose` | Safe client clarification message |
| `POST /api/acceptance` | Proposed acceptance / DoD criteria |
| `POST /api/work-pack` | Traceable tasks from Confirmed scope |
| `POST /api/export` | TXT / DOCX / PDF download |

```mermaid
flowchart LR
  A["/api/analyze"] --> L["Requirement ledger"]
  C["/api/compare"] --> D["Drift report<br/>added / removed / changed"]
  R["/api/reply"] --> L
  L --> B["Brief + checklist"]
  L --> Q["Gated questions"]
  L --> S["Readiness score"]
```

---

## Repository map

```
src/
  core/       firewall engine + impact · graph · clarify · snapshot
              acceptance · work-pack · compose · export
  server/     use cases, provider adapters, privacy, HTTP and export validation
  app/        Next.js pages, API routes, theme tokens and surface styles
  components/ landing experience and four workspace stages
  lib/        browser storage, SSE client, clipboard, sound and shared stream types
  evals/      labelled adversarial fixtures
tests/        core · api · usecases · workspace · storage
```

| To change | Start here |
|---|---|
| Landing sample or scroll tour | [Example ledger](src/components/landing/ExampleLedger.tsx) · [Stage tour](src/components/landing/StageTour.tsx) · [Animated background](src/components/landing/TraceField.tsx) |
| Action feedback | [Feedback button](src/components/FeedbackButton.tsx) · [Transitions](src/app/styles/actions.css) |
| Workflow order and stage navigation | [Stage catalog](src/lib/stages.ts) · [Workspace shell](src/components/workspace/WorkspaceShell.tsx) |
| Draft restoration and state transitions | [Browser storage](src/lib/storage.ts) · [Workspace reducer](src/components/workspace/workspace-state.ts) |
| Requirement inspection and source highlighting | [Requirement ledger](src/components/workspace/RequirementLedger.tsx) · [Evidence archive](src/components/workspace/EvidenceArchive.tsx) |
| Request editing and coverage | [Request editor](src/components/workspace/RequestEditor.tsx) · [Gap radar and recovery](src/components/workspace/AnalysisCoverage.tsx) |
| Client questions and replies | [Resolve stage](src/components/workspace/stages/ResolveStage.tsx) · [Reply reconciliation](src/core/reply/apply.ts) |
| Brief editing, work packs and signing | [Brief stage](src/components/workspace/stages/BriefStage.tsx) · [Work pack](src/components/workspace/WorkPackPanel.tsx) · [Scope fingerprint](src/components/workspace/ScopeFingerprint.tsx) |
| Theme, motion and responsive layouts | [Shared tokens](src/app/globals.css) · [Landing](src/app/styles/landing.css) · [Workspace](src/app/styles/workspace.css) |
| Verification and follow-up evidence | [Analysis pipeline](src/core/pipeline/analyze.ts) · [Evidence corpus](src/core/evidence/corpus.ts) |
| Commercial safeguards | [Decision rules](src/core/commercial/recognize.ts) · [Risk evaluation](src/core/commercial/evaluate.ts) · [Priority and questions](src/core/commercial/terms.ts) · [Radar](src/components/workspace/CommercialRadar.tsx) |
| File extraction and OCR | [Intake UI](src/components/SourceIntake.tsx) · [File readers](src/lib/intake/extract.ts) · [Worker assets](scripts/prepare-intake.mjs) |
| Document provenance and decisions | [Page coordinates](src/core/evidence/sources.ts) · [Reconciliation](src/core/evidence/reconcile.ts) · [Citations](src/core/evidence/citations.ts) |
| API input handling and streaming | [Request reader](src/server/http/read-json.ts) · [Streaming use case](src/server/usecases/analyze-stream.ts) |
| Document downloads | [Export use case](src/server/usecases/export.ts) · [PDF renderer](src/server/export/pdf.ts) · [DOCX renderer](src/server/export/docx.ts) |

---

## Setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

| Variable | Notes |
|---|---|
| `LLM_PROVIDER` | `azure` (default) or `openai` |
| `AZURE_OPENAI_API_KEY` | Required for Azure hybrid mode |
| `AZURE_OPENAI_BASE_URL` or `AZURE_OPENAI_ENDPOINT` | Foundry / OpenAI-compatible v1 root |
| `AZURE_OPENAI_DEPLOYMENT` | Chat deployment / model name |
| `OPENAI_BASE_URL` / `OPENAI_API_KEY` / `OPENAI_MODEL` | When `LLM_PROVIDER=openai` |
| `BRIEFREADY_FORCE_RULES=1` | Force rules-only (skip LLM) |

No credentials → rules-only. Keys never ship to the client.

---

## Verify

```bash
npm test          # unit + contracts + evals in suite
npm run eval      # labelled adversarial fixtures
npm run typecheck
npm run build
```

---

## Stack

Next.js 16 · React 19 · TypeScript · Tailwind · Zod · Azure OpenAI (optional) · Vitest · `localStorage` drafts

---

## Disclosure

CodeCrafters India 2026. Significant AI coding assistance was used. Azure OpenAI proposes candidates only; confirmation is deterministic verification.
