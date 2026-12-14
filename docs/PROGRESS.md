# BriefReady · Round 3 release and verification

**CodeCrafters India 2026** · Adit Jain · 14 December 2026

[Live product](https://briefready-tan.vercel.app) · [76-second pitch](https://briefready-tan.vercel.app/pitch) · [Final report (PDF)](BriefReady_aditjain2005_Final_Product.pdf) · [Technical architecture](ARCHITECTURE_HYBRID.md#where-data-travels)

## What changed after Round 2

Round 2 turned a pasted request into a brief. BriefReady now checks a proposal against a Word document, a screenshot and a scan. In the sample project, **the client revised the budget but left the deposit in dispute**. The freelancer can trace both decisions back to the original wording.

| Round 2 commitment | Delivered | Where to verify |
| --- | --- | --- |
| Multi-source evidence | Combine pasted text with PDFs, DOCX files and images. Trace a requirement to its source, compare matching excerpts and see which wording a revision replaced. | [Open the demo](https://briefready-tan.vercel.app/demo) and choose **Check budget** and **Trace contact form**. |
| Commercial safeguards | Review nine business terms separately from project readiness. Each open term has a priority, a potential impact and a question for the client. | In the demo, choose **Review risks**, then **Deposit**. Both clauses have page references. |
| MCP and connected workspaces | Five read-only Model Context Protocol tools and named browser projects are live. Private projects with Clerk and SQLite, including revocable access to a saved version, run on a configured local server. | [Run all five tools](https://briefready-tan.vercel.app/docs/mcp) · [Open browser projects](https://briefready-tan.vercel.app/projects) · [Verify private access locally](#private-projects) |

## Verify the release without signing in

Open the [guided demo](https://briefready-tan.vercel.app/demo) in a fresh browser window. It reads the four sample files on the device. Refreshing restarts the demo and leaves your regular workspace untouched.

1. **Check the budget.** The chat revises the budget to `$7,500`. The original `$5,000` is marked **Superseded** and still links to page 2 of the proposal. The contact form appears once in the requirement list with three matching excerpts.
2. **Resolve one disagreement.** In **Review risks**, select **Deposit**. The proposal asks for 25% up front and the Word document asks for 40%. Choose **Answer in Resolve**, enter `35%` and select **Apply answers**. The deposit changes to **Stated**. The dashboard and deadline still need decisions.
3. **Check a scope change.** In **Protect**, choose **Add a sample revision**, then **Compare scope**. The comparison flags a new login request. Dismissing the comparison preserves the current scope.
4. **Check the integration.** In the [MCP guide](https://briefready-tan.vercel.app/docs/mcp), select **Run all 5 tools**. Expect **5 of 5 returned**. Expand a response to inspect the evidence, gaps, questions, comparison or work pack.

To test persistence, extract the [sample ZIP](demo/briefready-sources.zip) and use the [regular workspace](https://briefready-tan.vercel.app/app). The [walkthrough](JUDGE_WALKTHROUGH.md) covers replies, saving a named project, reloading, checking the scope fingerprint and exporting the brief.

[Test results](#verification-results) · [Fixes](#what-testing-caught) · [Browser checks](#browser-checks) · [Known limits](#known-limits) · [Reproduction steps](#reproduce-the-checks)

## Verification results

We tested a clean checkout of [`2421e96`](https://github.com/Adit-Jain-srm/BriefReady/commit/2421e9614bb31dcf7a3769662ea9cb57fce207fd) and repeated the demo and project navigation on the public site. The [changes since the application build](https://github.com/Adit-Jain-srm/BriefReady/compare/7ed098c06a9b92a983dd84640619e09d9ebe7c3d...2421e9614bb31dcf7a3769662ea9cb57fce207fd) cover the report and architecture guide.

| Check | Observed result |
| --- | --- |
| [Unit and integration tests](../tests) | **346 tests passed across 47 files** with Vitest. |
| [Labelled evaluation](../tests/evals/harness.test.ts) | Nine fixtures and two checks of the evaluation harness passed separately. These 11 checks are included in the 346. |
| Clean build | A clean `npm ci`, strict lint, TypeScript checks and the Next.js production build passed on Node.js 24.3.0 with npm 11.3.0. |
| [Public demo](../scripts/verify-demo.mjs) | The pitch played with 34 English caption cues. The demo processed four files, resolved the deposit and flagged the new login request without changing the guest draft. |
| [Public project library](../scripts/verify-navigation.mjs) | Saved projects reopened in the same browser profile. An older tab could not overwrite a newer save. A separate profile could not open the project using its bookmark. |
| [MCP integration](../scripts/verify-mcp.mjs) | The SDK client exercised all five tools over local stdio and public Streamable HTTP. It checked citations, commercial risks, revision previews, work packs and invalid inputs. |

Browser checks used synthetic requests in fresh Chrome profiles at **1440 × 900** and **375 × 812**. The smaller viewport used reduced motion. We checked the resulting citations, decisions and downloaded files. Formal usability testing with freelancers remains outstanding.

## What testing caught

| Problem | Fix and regression check |
| --- | --- |
| A deposit or cancellation fee could be mistaken for the budget. | [Commercial tests](../tests/commercial/decisions.test.ts) keep fees separate from the budget and distinguish a deposit from the balance due on delivery. |
| Price ranges and explicit revisions could look alike. | [Price and intent tests](../tests/intake/round3.test.ts) keep both endpoints of a range open, preserve superseded quotes and trace a revised amount to the client’s reply. |
| A later-phase feature could enter launch tasks. | [Requirement tests](../tests/intake/decisions.test.ts) and the [MCP check](../scripts/verify-mcp.mjs) verify that confirmed work stays in the task list while disputed or deferred work stays out. |
| A paste during startup could be lost. A failed request could interrupt review. | The [reliability check](../scripts/verify-reliability.mjs) verifies that the editor waits until it can capture input and that a simulated HTTP 429 leaves the request available for retry. |
| Repeating an action could lose a decision. | Reanalysing unchanged evidence preserves applied replies. Rebuilding acceptance criteria keeps matching decisions. After reopening and rejecting a criterion, we reloaded and verified that it stayed rejected. |

## Browser checks

The [intake test](../scripts/verify-intake.mjs) records what changed after two client replies. The desktop and mobile layouts gave the same results in rules-only mode.

| Decision | After reading the four files | After entering `35%` and `Launch by June 20.` |
| --- | --- | --- |
| Budget | `$7,500` confirmed, `$5,000` superseded | Unchanged |
| Deposit | 25% and 40% in conflict | 35% stated |
| Open commercial terms | 6 of 9 | 5 of 9 |
| Deadline | May 12 and June 20 in conflict | June 20 confirmed |
| Admin dashboard | Inclusion and exclusion both cited | Still open |

### Additional scenarios

| Scenario | Observed result |
| --- | --- |
| Document intake and OCR | The four files produced seven source locations. The rules-only run verified 14 excerpts. An earlier Azure-assisted run verified 17. Both reached the same decisions on the budget, deposit and dashboard. |
| Scope review | The two replies survived reload and reanalysis. The scope fingerprint matched the confirmed requirements. Cancelling a replacement preserved all four files. Approving it cleared the previous attachments. |
| [Commercial review](../scripts/verify-commercial.mjs) | In a separate text-only example, answering the deposit reduced open terms from five to four. A cancellation answer of `TBD` stayed open. The scope score stayed unchanged after the deposit reply. Specific answers eventually brought all nine terms to **Stated**. |
| Exports | The checks downloaded TXT, DOCX and PDF files, parsed their contents and verified source references and commercial decisions. |
| Invalid input and recovery | Empty and oversized requests, an empty PDF, a malformed DOCX and a ninth attachment produced validation messages. Retrying after a simulated rate limit succeeded. |
| Navigation and saved work | Browser Back prompted before leaving unsaved edits. We copied a guest draft into a named project, edited it, reopened it and deleted it. The original draft stayed intact. |

### Private projects

**Local verification only.** The [public library](demo/browser-projects.png) uses IndexedDB. The [private library](demo/projects.png) uses Clerk and SQLite. The results below come from the separate [two-account check](../scripts/verify-projects.mjs) against a Clerk development instance.

- The owner copied, renamed and reopened a project. A second account could neither see it in the library nor open, edit, delete or grant access to it.
- Cancelling a scope change preserved the prior version. Approving it saved the new request. The server rejected a replacement without matching approval.
- All five tools read the authorised version. Revoking access blocked the next read. [Storage tests](../tests/projects/projects.test.ts) also cover grant expiry, replacement and invalidation on save.

## Known limits

- English OCR can misread a poor scan. Low-confidence text needs review, and visual requirements conveyed only through a diagram need a written description. Word page references depend on saved page breaks.
- Clearing site data removes saved browser projects. Projects created in a private window disappear when that session ends. Export a copy before leaving. Hosted private sign-in remains outstanding.
- Model suggestions can vary between runs. The excerpt counts describe the sample files in those runs. Recognition accuracy on other documents remains unmeasured.

## Reproduce the checks

### Clean checkout

Use Node.js 24 and npm from the [setup guide](../README.md#run-locally). These commands work without model or Clerk credentials. In a configured checkout, set `BRIEFREADY_FORCE_RULES=1` for a rules-only run.

```sh
git clone https://github.com/Adit-Jain-srm/BriefReady.git
cd BriefReady
npm ci
npm test
npm run eval
npm run lint -- --max-warnings=0
npm run typecheck
npm run verify:mcp
npm run build
```

### Local browser runs

After the build, run these commands one at a time. Each starts and stops a server on port `4193`. Install Chrome or set `CHROME_PATH` to a Chromium executable. The [browser runner](../scripts/browser-checks.mjs) uses rules-only analysis by default. Local screenshots and parsed downloads are written under `test-results/` and excluded from Git.

```sh
npm run verify:demo
npm run verify:navigation
npm run verify:intake
npm run verify:commercial
npm run verify:reliability
```

### Public deployment

These checks use synthetic requests. The browser tests run in fresh profiles. The MCP check exercises both the local stdio server and the deployed HTTP endpoint.

```sh
npm run verify:demo -- --public
npm run verify:navigation -- --public
npm run verify:mcp -- --http https://briefready-tan.vercel.app
```

### Optional checks with credentials

| Check | Setup and command |
| --- | --- |
| Local private projects | Configure [Clerk development keys](../README.md#save-a-private-project) before building. Run `npm run verify:projects` after the other browser checks. It uses a separate SQLite file and creates two temporary accounts, then removes them on exit. |
| Model-assisted analysis | [Configure a provider](../README.md#configure-analysis) and run `npm run verify:intake -- --live`, then `npm run verify:commercial -- --live`. These desktop checks use the local build, send synthetic text to the provider and require a successful model response. Provider charges may apply. |

## Release history

| Date | Milestone |
| --- | --- |
| 6 Dec | [Round 2 workspace](https://github.com/Adit-Jain-srm/BriefReady/commit/d6c20fe1cead525911465ba8b1e94aee911a2805) supported pasted requests, clarification, brief generation, comparison and exports. |
| 12 Dec | [Streaming analysis](https://github.com/Adit-Jain-srm/BriefReady/commit/1f6c16d31c8e93fe192d1e2326ed952227635c35) added progress updates and source inspection. |
| 13 Dec | [Document intake and commercial review](https://github.com/Adit-Jain-srm/BriefReady/commit/db062253e1f1d2514b5ad16996dde7cd34d49b70), [private workspaces and MCP](https://github.com/Adit-Jain-srm/BriefReady/commit/983b6a92c91e8f0c24990a5696863c552f645d62) and [browser projects](https://github.com/Adit-Jain-srm/BriefReady/commit/7b54c1409b0961f8c54738617b42d6c67bd3d962) shipped. |
| 14 Dec | The [guided demo and public MCP endpoint](https://github.com/Adit-Jain-srm/BriefReady/commit/695f30c09cab6b340ccd3ad59107bf77457afa22) made the workflows reproducible without setup. The final review covered [pricing and launch scope](https://github.com/Adit-Jain-srm/BriefReady/commit/7ed098c06a9b92a983dd84640619e09d9ebe7c3d), the [submission PDF](BriefReady_aditjain2005_Final_Product.pdf) and [data flow](ARCHITECTURE_HYBRID.md#where-data-travels). |

[Round 1 plan](BriefReady_aditjain2005_round1.pdf) · [Earlier implementation brief](BriefReady_aditjain2005_Implementation.pdf) · [Round 3 submission guide](FINAL_SUBMISSION.md) · [MCP documentation](../developer/index.mdx)
