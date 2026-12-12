# Round 2 submission narrative (BriefReady)

Use this text when updating the Round 2 PDF/DOCX package.

## Product

BriefReady clarifies vague client requests into an evidence-backed ledger. The hybrid design is intentional: an LLM (Azure OpenAI by default, OpenAI-compatible switch available) **proposes** candidates; a pure TypeScript verification engine **decides** status; the user keeps final control in Analyse → Resolve → Brief → Protect.

## Azure deviation (why not “chatbot wrapping”)

Azure never independently establishes Confirmed. Every Confirmed / Unclear / Excluded claim needs a verbatim quote and validated offsets. Invented titles, stolen quotes, and prompt-injection spans are demoted or dropped. Missing Azure credentials fall back to a complete rules-only path.

## Round 3 improvements

1. **Scope change impact analyzer** — compare thickens with severity + risk flags (Protect).
2. **Decision dependency graph** — deterministic order for questions/conflicts (Resolve).
3. **Acceptance / DoD builder** — proposed criteria from Confirmed deliverables/features; user confirm/reject before export (Brief).

## Additional differentiators

- Unused-clause recovery (bounded second proposal)
- Minimum clarification set targeting `ready_to_plan`
- Safe client message composer
- SHA-256 signed Confirmed-scope snapshots
- Traceable work pack + TXT/DOCX/PDF export

## AI coding disclosure

Significant AI coding assistance was used throughout design and implementation. Tests (`npm test`, `npm run eval`) and the verification firewall are the authority for correctness claims.

## Demo

Follow `docs/JUDGE_WALKTHROUGH.md` on the public Vercel URL (`https://briefready-tan.vercel.app`).

The workspace follows Analyse → Resolve → Brief → Protect on `/app?stage=…`. Drafts persist in `briefready:draft:v2`; landing ceremony uses `briefready:ceremony:request`.

Round 2 PDF package: `docs/BriefReady_aditjain2005_round2.pdf` (regenerate with `node scripts/build-round2-pdf.mjs`).
