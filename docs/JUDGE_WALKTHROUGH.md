# Judge walkthrough (5 steps)

Public product: [https://briefready-tan.vercel.app](https://briefready-tan.vercel.app) — landing `/` → workspace `/app`.

1. **Landing ceremony** — Open `/`. Scroll the film (or use the reduced-motion poster). Use **Sample** / **Detailed**, or paste your own request → **Analyse request** → lands on `/app?stage=analyse` with that request (prior draft ledger cleared).
2. **Analyse** — Click **Analyse request**. Inspect ledger, readiness, gap radar, unused clauses. Optional: **Recover unused clauses** when an LLM provider is configured and hybrid mode is active.
3. **Resolve** — Open stage 02. Follow **Ask these N first** and **Ask / resolve in this order**, choose conflict sides if any, answer questions → **Apply answers**, **Compose client message** (copy or download).
4. **Brief** — Open stage 03. Edit brief sections, **Build proposed criteria** / confirm / reject, refresh work pack (JSON/Markdown download), **Export** TXT / DOCX / PDF.
5. **Protect** — Open stage 04 after preparing the brief. **Sign Confirmed scope** and **Verify**, then compare later requests against that signed baseline: paste a revised scope (e.g. add “admin dashboard”), **Compare scope**, read **Impact severity**, and optionally **Adopt revised analysis as current scope**.

## Principle reminder

Azure (or any LLM) proposes. Verification engine decides. User retains final control.

## Local gate before demo

```bash
npm test
npm run eval
npm run typecheck
npm run build
npm run lint
```
