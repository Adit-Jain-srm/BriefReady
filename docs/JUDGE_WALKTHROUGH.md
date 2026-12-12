# Judge walkthrough (5 steps)

Public product: [https://briefready-tan.vercel.app](https://briefready-tan.vercel.app) — landing `/` → workspace `/app`.

1. **Landing** — Open `/`. Try **Confirmed**, **Unclear** and **Excluded** to inspect the highlighted sample. Select **Use sample** or paste a request and choose **Analyse request**. This starts a new draft in `/app?stage=analyse`.
2. **Analyse** — A request submitted on the landing page starts analysing automatically. Filter the requirement ledger, select a finding to see its exact wording in **Source evidence**, then use **Back to ledger**. Use **Recover unused clauses** when a hybrid analysis has uncovered text.
3. **Resolve** — Select a priority question to jump to its answer, or open **Resolve order** to see dependencies. Use **Compose client message** to copy or download questions. Enter the client’s replies and choose **Apply answers**.
4. **Brief** — Open stage 03. Edit brief sections, **Build proposed criteria** / confirm / reject, refresh work pack (JSON/Markdown download), **Export** TXT / DOCX / PDF.
5. **Protect** — Use **Sign scope** and **Verify** to check the current ledger. To inspect drift, enter baseline and revised request text and choose **Compare scope**. Adopt the revised analysis or dismiss the comparison to keep the current ledger.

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
