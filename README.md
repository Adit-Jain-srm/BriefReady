# BriefReady

**From vague requests to verified expectations.**

Project Scope Clarification and Intelligence Platform for freelancers and small teams. Paste one client request, extract evidence-linked requirements, surface gaps and ambiguities, then edit and copy a project brief.

## Architecture principle

> Azure proposes. The verification engine decides. The user retains final control.

Azure OpenAI may propose requirements, categories, explanations and clarification questions. It **never independently establishes Confirmed**.

### Safeguards

1. **Exact evidence** — Confirmed / Unclear items require a verbatim `source_quote` with validated character offsets.
2. **Semantic consistency** — Negation, hedging, contradictions and context are checked after quote match.
3. **Rules authority** — Deterministic rules override Azure for Missing, Unclear and exclusions.
4. **Uncertainty → Unclear** — Ambiguous evidence is never promoted to Confirmed.
5. **Confirmed-only brief** — Unresolved fields remain `To be confirmed`.

## Stack

- Next.js · React · TypeScript
- Tailwind CSS
- Zod validation
- Azure OpenAI (optional; rules-only fallback)
- Browser `localStorage` drafts
- Vitest for engine invariants

## Layout

| Path | Role |
|---|---|
| `src/core/` | Pure analysis engine (no Next/React) |
| `src/server/` | API use-cases, Azure provider, privacy |
| `src/app/` | UI shell |
| `tests/core/` | Firewall and domain invariants |

## Setup

```bash
npm install
cp .env.example .env.local
# Fill AZURE_OPENAI_* if you have a deployment
npm run dev
```

Without Azure credentials the app runs in **rules-only** mode.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Local development |
| `npm run build` | Production build |
| `npm test` | Engine + eval harness tests |
| `npm run eval` | Labelled adversarial eval fixtures only |
| `npm run typecheck` | TypeScript |

## Disclosure

Built for CodeCrafters India 2026. Significant AI coding assistance was used during development. The product uses Azure OpenAI for candidate proposals only; confirmation is deterministic.
