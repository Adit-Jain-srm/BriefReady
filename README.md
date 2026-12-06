# BriefReady

**From vague requests to verified expectations.**

Project scope clarification for freelancers and small teams. Paste a client request → extract evidence-linked requirements → surface gaps, conflicts, and questions → edit and copy a brief. Assumptions never become Confirmed without verbatim source evidence.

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
| `/` | Brand landing film → Analyse ceremony |
| `/app?stage=` | Product workspace: Analyse → Resolve → Brief → Protect |

See `PRODUCT.md`, `DESIGN.md`, and `docs/JUDGE_WALKTHROUGH.md`.

## API

| Route | Purpose |
|---|---|
| `POST /api/analyze` | Full hybrid analysis (`recover?: boolean`) |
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
  server/     usecases · LlmProposalProvider (Azure + OpenAI-compatible)
  app/        landing / · workspace /app · API routes
  components/ workspace stages · landing film
  evals/      labelled adversarial fixtures
tests/        core · api · usecases · workspace · storage
```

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
