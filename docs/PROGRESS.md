# Implementation and verification record

**Final release** · 14 December 2026 · [Live app](https://briefready-tan.vercel.app)

## What changed

| Milestone | Scope |
| --- | --- |
| [Round 1 plan](BriefReady_aditjain2005_round1.pdf) | A pasted request, rules-based checks, an editable brief and a comparison step. The [original Word document](BriefReady_aditjain2005.docx) is historical. |
| [December 6 build](https://github.com/Adit-Jain-srm/BriefReady/commit/d6c20fe1cead525911465ba8b1e94aee911a2805) | Four workspace stages, provider proposals, scope verification, replies, planning, comparison and exports. |
| [December 8 presentation](https://github.com/Adit-Jain-srm/BriefReady/commit/b363a9ca965455878b5ea66445cb2cf2b52bf9cd) | Landing presentation and selection contrast changes. |
| [December 12 build](https://github.com/Adit-Jain-srm/BriefReady/commit/1f6c16d31c8e93fe192d1e2326ed952227635c35) | Streaming analysis, source inspection and workspace interaction updates. |
| [December 13 build](https://github.com/Adit-Jain-srm/BriefReady/commit/db062253e1f1d2514b5ad16996dde7cd34d49b70) | Document and image intake, source reconciliation, commercial safeguards and browser verification. |
| Connected workspaces | Five read-only MCP tools, private projects with Clerk and libSQL, explicit save confirmation and revocable access to one saved version. |

The [final report](BriefReady_aditjain2005_Final_Product.pdf) and [submission guide](FINAL_SUBMISSION.md) cover the three Round 2 commitments and the reliability fixes. The [developer guide](../developer/index.mdx) covers the MCP client. The [public library](https://briefready-tan.vercel.app/projects) uses browser storage. Clerk sign-in and project grants run on the configured local server.

## Reproduce the checks

Use Node.js 24, npm and a clean checkout. The reviewed build used Node.js 24.3.0. Provider credentials are optional. Set `BRIEFREADY_FORCE_RULES=1` in the environment when running the suite in a configured workspace.

```sh
npm ci
npm audit
npm test
npm run eval
npm run lint -- --max-warnings=0
npm run typecheck
npm run verify:mcp
npm run build
```

| Check | Observed result at the reviewed build |
| --- | --- |
| [Vitest suites](../tests) | 346 tests passed across 47 files on 14 December 2026. |
| Clean installation | The initial audit flagged three development packages. With Vitest 4.1.12, `npm ci` completed and `npm audit` reported zero vulnerabilities on 13 December 2026. The production dependency versions stayed unchanged. |
| [Labelled evaluation](../tests/evals/harness.test.ts) | 9 fixtures and 2 harness checks passed. These 11 tests are included in the total above. |
| Static checks and production build | Type checking, lint and the Next.js production build passed. |
| [MCP stdio](../scripts/verify-mcp.mjs) | An SDK client discovered five tools and checked their read-only annotations, excerpts, risk, comparison, tasks and input errors. |

## Follow-up review · 14 December 2026

The [price and intent suite](../tests/intake/round3.test.ts) covers 34 cases for revised and competing amounts, reply provenance, future phases, preferences, exclusions and matching MCP output. Regression checks keep deposit and cancellation options out of the project budget. They preserve the full wording of a price range and check that a later-phase item such as a calendar stays outside launch tasks even when it shares a sentence with a launch feature. The [demo check](../scripts/verify-demo.mjs) plays the captioned pitch and then runs the sample without overwriting an existing draft. It verifies the $7,500 citation, three matching contact form excerpts, competing deposits, a 35% answer, a login revision and all five HTTP tool responses.

An earlier review added 13 regression cases across two suites.

- [Requirement decisions](../tests/intake/decisions.test.ts) check repeated instructions to retain features, a separate removal in the same sentence and a conflicting exclusion across sources. A disputed feature stays out of the work pack.
- [Commercial decisions](../tests/commercial/decisions.test.ts) check alternative fees, currency ranges, the difference between a contract price and a cancellation fee, and the distinction between a deposit and the balance due on delivery.

The desktop and mobile retry scenario now checks both the retained features and the unresolved cancellation fee. A separate MCP client check verified the corresponding quotes, open questions, work pack and unchanged comparison.

## Public protocol and demo checks

```sh
npm run verify:mcp -- --http https://briefready-tan.vercel.app
npm run verify:demo -- --public
```

The first check starts a local stdio process and then connects to the deployed MCP service. The second uses fresh desktop and mobile browser contexts. For local checks, omit `-- --public` and use `npm run verify:demo` after building.

## Browser checks

Run these **sequentially** after the production build. Each starts and stops a local server on port 4193. The navigation and private checks use `localhost`. Install Chrome or set `CHROME_PATH` to a Chromium executable. The default runs force rules-only analysis at 1440 × 900 and 375 × 812. The phone viewport requests reduced motion.

```sh
npm run verify:navigation
npm run verify:intake
npm run verify:commercial
npm run verify:reliability
```

| Scenario | Observed result |
| --- | --- |
| [Project navigation](../scripts/verify-navigation.mjs) | The homepage and workspace exposed both links. The previous project URL preserved its ID and stage. Copies, blank projects, edits and deletes survived navigation without changing the original guest draft. |
| Browser storage | An older tab could not overwrite a more recent revision. A separate profile could not open the bookmarked project. Cancelling preserved a blank project and approval saved the analysed request. |
| [File intake](../scripts/verify-intake.mjs) | Four files produced seven source locations and 14 verified excerpts. Three excerpts supported the contact form. The newer budget superseded $5,000. The conflicting dates and dashboard stayed outside the initial fingerprint. |
| Replies and comparison | A 35% deposit and June 20 deadline persisted after reload and reanalysis. The dashboard dispute stayed open. Cancelling adoption retained the files. Confirming replacement cleared the attachments. |
| [Commercial review](../scripts/verify-commercial.mjs) | The separate paste-only case went from five open terms to four after the deposit answer. A tentative cancellation stayed open. Specific answers brought all nine terms to Stated. |
| [Startup, invalid input and recovery](../scripts/verify-reliability.mjs) | The initial HTML kept the editor disabled until it could track input. Empty and oversized text, empty PDF, malformed DOCX and nine attachments were rejected. A simulated HTTP 429 preserved the request for retry. Rebuilding criteria retained a confirmation. Reopening, rejecting and reloading preserved the new decision. |
| Unsaved edits | Browser Back prompted before leaving changed projects, including a newly created project. |
| Downloads | The checks parsed TXT, DOCX and PDF content for commercial decisions and file evidence. |

See the [browser project list](demo/browser-projects.png) and [private library](demo/projects.png). Run `npm run verify:navigation -- --public` to exercise the deployed site with a fresh browser profile. This opens the first-party MCP guide and sends synthetic requests to the live analysis provider. It creates and deletes only local test projects.

Screenshots, example documents and parsed results are written under `test-results/navigation/`, `test-results/intake/` and `test-results/commercial/`. These local outputs are ignored by Git. The [demo pack](demo/briefready-sources.zip) contains just the four synthetic inputs used by the intake scenario.

### Private projects

Configure a [Clerk development instance](../README.md#save-a-private-project) before building. After the other browser checks finish, run `npm run verify:projects`. This starts the production build on `localhost:4193`, creates two temporary Clerk test accounts, uses a separate SQLite file under `test-results/projects/` and removes the accounts on exit.

- The owner copied a browser draft, edited and renamed it, then reloaded the saved brief. Anonymous access returned 401. The second account could neither find the project in its list nor open, update, delete or authorise it.
- All five tools read the saved project without disclosing an edited private note. After revocation the same client could no longer read the work pack.
- The owner API rejected missing or mismatched scope approval with 409 and an invented requirement with 400. The original project stayed unchanged.
- Cancelling a scope change preserved the prior request. Approving it saved the new request. Deletion removed the project and left the original browser draft intact.
- [Storage tests](../tests/projects/projects.test.ts) cover reopening the database, stale revisions, grant expiry, replacement and invalidation on save, evidence validation and the Vercel configuration guard.

### Optional provider check

```sh
npm run verify:intake -- --live
npm run verify:commercial -- --live
```

These commands use the local production server with the configured provider and a desktop viewport. They send synthetic text to the provider and can incur charges. They require a successful provider response. The earlier [file and commercial release](https://github.com/Adit-Jain-srm/BriefReady/commit/db062253e1f1d2514b5ad16996dde7cd34d49b70) also passed both workflows on the public deployment. The private project checks above use local storage and development accounts.

## Production verification

The [four-source demo and HTTP MCP release](https://github.com/Adit-Jain-srm/BriefReady/commit/695f30c09cab6b340ccd3ad59107bf77457afa22) passed the desktop and mobile demo, browser project navigation and the SDK checks over stdio and public HTTP. The pitch played in both viewports. The 34 English caption cues matched across the MP4, SRT and browser track. The closing QR code decoded at widths of 640, 1280 and 1920 pixels.

The earlier [application release](https://github.com/Adit-Jain-srm/BriefReady/commit/b0079a01c6263bbacb840fc0ecf84c5362d544de) was deployed to [Vercel](https://briefready-tan.vercel.app). In fresh Chrome profiles, desktop and mobile navigation passed with browser projects. The desktop check also opened the MCP guide.

The intake and commercial scenarios ran against the public URL with synthetic inputs and Azure proposals enabled. The four-source case returned 17 verified excerpts in that run. Both modes confirmed the $7,500 revision, preserved the disputed deposit and kept the dashboard open. The exact number of proposals can vary. Reloading preserved the 35% deposit and June 20 answer. The checks parsed the TXT, DOCX and PDF downloads.

## Earlier implementation brief

The earlier [implementation PDF](BriefReady_aditjain2005_Implementation.pdf) has a separate build process. To regenerate that document, edit the [narrative](SUBMISSION_NARRATIVE.md) and run `node scripts/build-submission.mjs` from the repository root. Each second-level heading starts a page. The generator reads the screenshot and links from the narrative and checks for footer overflow. Inspect the output, then follow the [walkthrough](JUDGE_WALKTHROUGH.md) in a private window before sharing it.
