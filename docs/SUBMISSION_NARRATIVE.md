# BriefReady

Adit Jain · CodeCrafters India 2026 · Implementation review

[Live demo](https://briefready-tan.vercel.app) · [Repository](https://github.com/Adit-Jain-srm/BriefReady) · [MCP guide](https://briefready-tan.vercel.app/docs/mcp)

## Which client instruction still stands?

A freelancer receives a proposal, a scope document and a screenshot of a client chat. The client has revised the budget, but the documents still disagree on the deposit and whether to build a dashboard. What can the freelancer safely include in the quote?

BriefReady ties requirements to the words that support them. Review the evidence in Analyse, ask focused questions in Resolve, export the work in Brief and check later changes in Protect.

![The live workspace shows a 25% deposit in the proposal and 40% in the scope document. The contact form has three matching excerpts.](demo/analysis.png)

### Try it without files

At briefready-tan.vercel.app, paste "Build a website with a contact form. Deposit 25%. Deposit 40%." Choose Analyse request, then Deposit. Both figures should appear beside a single question about the advance payment.

## Four files, one review

The demo uses a two-page proposal, a two-page Word document, a chat screenshot and two scanned pages with selectable headers. All seven source locations are synthetic.

### Multi-source evidence

The browser reads PDF and DOCX text and runs English OCR on images and scans. A reviewer can move between matching excerpts and inspect page references. A supported revision keeps the earlier quote visible as superseded.

| Decision | Evidence | Result |
| --- | --- | --- |
| Contact form | Proposal, scope and chat | One item with three excerpts |
| Budget | $5,000 in the proposal, explicitly revised to $7,500 in chat | $7,500 confirmed |
| Deposit | 25% and 40% on page 2 of the two documents | P1 commercial conflict |
| Launch | May 12 in the scope, June 20 in the scan | Ask for a date |
| Dashboard | Requested in the proposal, excluded in the scope | Leave the decision open |

### Commercial safeguards

The risk radar checks payment terms, deposits, milestones, revision limits, IP ownership, licensing, cancellation, handover and maintenance. Each open term has a priority, an explanation of the risk and a question. Commercial answers are tracked separately from project readiness.

### After the client replies

Enter 35% for the deposit and "Launch by June 20." for the deadline. Reload the draft. Both decisions persist and the dashboard stays unresolved. The brief carries the commercial review into TXT, DOCX and PDF. Confirmed work also produces tasks with requirement IDs and quotes.

## What the engine checks

### From the original plan to the current build

Round 1 proposed rules for one pasted request. The working app adds an optional Azure OpenAI or OpenAI-compatible proposal step. It also supports file evidence, client replies, proposed acceptance criteria and comparisons that show the impact of changing scope.

### Verification before confirmation

Next.js streams a rules preview while the server prepares the final analysis. TypeScript checks source spans, negation, uncertainty and contradictions. A model suggestion alone cannot confirm a requirement. Rules remain available if the provider fails.

### What the fingerprint covers

Protect computes SHA-256 over the confirmed ledger. A reviewer can compare a revised request before replacing the draft. The fingerprint checks that the confirmed requirements still match. It cannot establish client identity or approval.

### Privacy and limits

Files stay in the browser. Extracted text and source metadata reach the server. Targeted masking reduces what a configured provider sees, but sensitive wording can remain. Guest drafts stay in this browser. A private save stores extracted text and review state on the server. Check OCR, amounts and unusual commercial clauses manually.

### Test evidence

The final release passed 346 tests across 47 files, including 11 evaluation checks. Desktop and mobile browser checks exercised the file and commercial workflows, including exported documents. These checks establish behaviour on the tested cases. No user-study or accuracy claims are made.

[Watch the walkthrough](https://briefready-tan.vercel.app/pitch) and [try the same files](https://briefready-tan.vercel.app/demo) without replacing a guest draft.

## Private projects and MCP

The public site saves named projects in the current browser profile. The local server also supports private projects with Clerk. Copying the guest draft is optional. Changes to confirmed scope require separate approval.

![The local project library after a reviewer copied, edited and reopened a synthetic studio brief.](demo/projects.png)

### What an assistant can do

Five read-only Model Context Protocol tools analyse requests, identify gaps, retrieve questions, compare revisions and generate work packs. Text runs through the shared rules engine over public Streamable HTTP or local stdio. An owner can grant access to one saved analysis for an hour and revoke it earlier. The assistant cannot adopt changes.

### What we verified

Only the owner could open or change a private project in a two-account test. All five tools worked with the grant and a repeat call failed after revocation. Browser tests covered project reloads and rejected stale writes.
