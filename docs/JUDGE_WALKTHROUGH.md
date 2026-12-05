# Judge walkthrough (5 steps)

Public product: [https://briefready-tan.vercel.app](https://briefready-tan.vercel.app) — landing `/` → workspace `/app`.

1. **Landing ceremony** — Open `/`. Scroll the film (or use the reduced-motion poster). Paste or keep the sample request → Analyse → lands on `/app?stage=analyse` with the request prefilled.
2. **Analyse** — Click **Analyse request**. Inspect ledger, readiness, gap radar, unused clauses. Optional: **Recover unused clauses** when Azure is configured.
3. **Protect** — Open stage 02. Seed baseline from the analysed request, paste a revised scope (e.g. add “admin dashboard”), **Compare scope**, read impact severity, **Sign Confirmed scope**, then **Verify**.
4. **Resolve** — Open stage 03. Follow **Ask these N first**, choose conflict sides if any, answer questions → **Apply answers**, **Compose client message**.
5. **Brief** — Open stage 04. Edit brief sections, build/confirm acceptance criteria, refresh work pack, **Export** TXT / DOCX / PDF (fingerprint included when signed).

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
