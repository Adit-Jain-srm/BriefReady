# BriefReady · Final submission

**CodeCrafters India 2026** · Adit Jain · Team aditjain2005 · 14 December 2026

BriefReady helps a freelancer answer a practical question before quoting a job. When a proposal, a chat and a later document disagree, which instructions still stand? The reviewer can follow a decision back to the quoted words, ask for missing terms and export a brief that separates agreed work from open questions.

**[Open the product](https://briefready-tan.vercel.app)** · [Source repository](https://github.com/Adit-Jain-srm/BriefReady) · [Final product PDF](BriefReady_aditjain2005_Final_Product.pdf) · [Run locally](../README.md#run-locally)

[Watch the 76-second pitch](https://briefready-tan.vercel.app/pitch) · [Try the four-file demo](https://briefready-tan.vercel.app/demo) · [Run all five MCP tools](https://briefready-tan.vercel.app/docs/mcp)

## Reproduce a decision

The guided demo processes the actual samples. Select **Check budget**, **Trace contact form** and **Review risks**. Refresh resets the demo. Use the regular workspace below to check persistence.

1. Extract the [four sample files](demo/briefready-sources.zip). Open the [workspace](https://briefready-tan.vercel.app/app) in a fresh browser profile. Attach `proposal.pdf`, `scope.docx`, `chat.png` and `scan.pdf` in order. Select **Analyse request**.
2. Find three matching contact form excerpts and a revised budget of $7,500. The earlier $5,000 is superseded. The deposit remains disputed because two sources give 25% and 40%.
3. Open **Deposit** and choose **Answer in Resolve**. Apply `35%` and reload. Check that the dashboard remains unresolved. Open **Brief** to review and export the result.
4. Follow the [walkthrough](JUDGE_WALKTHROUGH.md) to inspect a date conflict, verify the scope fingerprint and compare a revision. For a quick text-only check, paste `Build a website with a contact form. Deposit 25%. Deposit 40%.`

## What changed after Round 2

Round 2 took a pasted request through analysis, clarification, an editable brief and comparison. The final release extends that workflow in three ways.

| Commitment | Delivered | Design decision |
| --- | --- | --- |
| Multi-source evidence and vision | PDF, DOCX and image intake with file, page and excerpt references. Matching sources combine. Disputes stay open and explicit revisions retain the previous wording. | English OCR reads text in screenshots and scans on the device. Describe purely visual requirements in words. DOCX pages depend on saved or explicit breaks. |
| Commercial safeguards | Nine independent checks surface unresolved business terms, impact and prioritised questions. Replies and exports retain the commercial review. | Project readiness and commercial decisions are separate. A high readiness score can coexist with an unresolved deposit. |
| MCP and connected workspaces | Five read-only tools share the analysis engine over public Streamable HTTP and local stdio. Clerk owners can persist projects, approve scope changes and grant temporary access to one saved version. | The public demo uses browser projects. Private sign-in runs on a [configured local server](../README.md#save-a-private-project). Hosted private storage and an owned sign-in domain remain planned. |

**How to verify private storage.** The [private library screenshot](demo/projects.png) and [pitch](https://briefready-tan.vercel.app/pitch) show the local configuration. Follow the [local setup](../README.md#save-a-private-project), build with Clerk development keys, then run `npm run verify:projects`. The [two-account browser test](../scripts/verify-projects.mjs) checks access denial, cancellation, approval, all five connected tools and revocation. A visitor to the public site can use browser storage and the text-only tools without registering.

### Additional fixes

- The guided demo extracts the four files without touching a guest draft. The public MCP guide lets a visitor run all five tools.
- Budget revisions preserve older quotes across pasted text, files and replies. Price ranges keep both endpoints. Alternative deposit and cancellation amounts stay separate from the project price. A later phase, optional request or disputed price stays outside confirmed launch work.

- The engine handles negated removals and revised dates more carefully. A provisional choice between conflicting excerpts stays provisional until evidence supports it.
- Repeating analysis on unchanged sources preserves applied answers. Criteria retain decisions when their evidence matches. A reviewer can reopen a decision.
- Deposit detection separates the project budget from the upfront payment. Cancellation fee conflicts retain both excerpts. An unrelated reply leaves the question open.
- The editor waits for the page to accept input so a paste during startup cannot be lost. Failed requests can be retried. The client limits waiting time and stops on the final stream message. Edited projects warn before navigation and stale saves cannot overwrite newer work.
- Private saves check supporting citations as well as the main claim. Comparing unchanged evidence in the workspace or through MCP retains the reviewed history.

## Features available on the public site

- Open an isolated four-file demo or start from an example, pasted request or attachments.
- Combine up to eight PDFs, DOCX files, PNGs, JPEGs or WebP images with text.
- Read selectable PDF text and use English OCR for screenshots and scanned areas.
- Inspect extraction, reorder documents and mark revisions.
- Follow analysis progress and inspect a rules preview.
- Filter confirmed, excluded, unclear and superseded instructions.
- Trace matching excerpts to a file and page, with OCR confidence where available.
- Inspect scope readiness, missing details, contradictions and unused clauses.
- Review payment terms, deposits, milestones, revisions, IP, licensing, cancellation, handover and maintenance.
- Expand the agreement summary and review each open term’s impact, priority and clarification question.
- Review dependencies, compose a client message and record answers against the relevant decisions.
- Edit the brief and keep later-phase requests separate from launch work.
- Build, confirm, reject and reopen proposed acceptance criteria.
- Export PDF, DOCX or TXT briefs.
- Download Markdown implementation tasks with evidence quotes and requirement IDs.
- Record and verify a SHA-256 fingerprint of confirmed scope.
- Compare a revision, inspect the impact and choose whether to replace the current scope.
- Resume an autosaved guest draft or create, copy, save, reopen and delete named browser projects.
- Run the five read-only MCP tools for analysis, gaps, questions, comparisons and work packs over Streamable HTTP.
- Navigate all four stages on desktop or mobile with reduced motion support.

The fingerprint covers the confirmed ledger. It excludes edited prose and commercial answers. Obtain client approval separately. See [input limits and privacy](../README.md#inputs-and-privacy).

## Technical implementation

1. **Browser.** The Next.js and React workspace runs PDF.js, DOCX XML extraction and Tesseract.js OCR. Original files stay on the device. The API receives extracted text, filenames and page metadata.
2. **Analysis.** TypeScript rules produce a preview. Optional Azure OpenAI or OpenAI-compatible proposals pass through quote, context and intent checks before they can affect the ledger. Selected identifiers are masked for provider calls. Sensitive text can remain. A provider failure leaves rules available.
3. **Review.** The shared engine reconciles requirements, evaluates commercial terms and derives questions. The final result drives brief sections, exports, scope comparison and tasks. Editing prose does not create verified evidence.
4. **Persistence.** The guest draft uses localStorage. IndexedDB stores named browser projects. Clearing site data removes those copies. Private workspaces use Clerk and SQLite via libSQL, with owner checks, evidence validation, revision checks and explicit approval for changed scope.
5. **Integration.** The Vercel deployment serves a stateless text-only MCP endpoint. The same SDK server runs locally over standard input and output without a web server. A project grant reads one saved version through the server. The reviewer controls adoption in the app.

**Hardest problem.** An exact quote can still be the wrong decision. The word “dashboard” appears both in a request and an exclusion. The engine checks offsets, nearby language, timing and evidence quality, then reconciles competing claims. It keeps the dashboard open while accepting a separately documented budget change. Replaying an answer updates the applicable decision without silently promoting other disputed work.

[Architecture, routes and data flow](ARCHITECTURE_HYBRID.md) · [Code map](../README.md#architecture-and-repository-map) · [MCP tool reference](../developer/tools.mdx)

## Verification

The 14 December review passed **346 tests across 47 files**, including 9 labelled fixtures and 2 evaluation harness checks. Regression tests cover disputed commercial terms, removal instructions, price changes, reply provenance and later phases. The 11 evaluation checks also passed separately. Strict lint, TypeScript and the Next.js production build passed on Node.js 24. The [test record](PROGRESS.md) lists commands, setup and expected results.

| Journey | Observed result |
| --- | --- |
| Guided demo and public tools | Fresh desktop and mobile profiles played the captioned video, checked citations and the 35% answer, compared an added login and called all five tools. The pre-existing guest draft stayed unchanged. |
| Four sources to handoff | 14 verified excerpts. The revised price, disputed deposit, date reply and unresolved dashboard survived the relevant review steps. The checks parsed the TXT, DOCX and PDF exports and exercised cancelled and confirmed replacement. |
| Commercial decisions | A reply settled only the intended term. A tentative answer stayed open. Specific answers resolved all nine terms in the test case. |
| Reliability and navigation | Empty input, invalid files and oversized requests stopped before analysis. Retry after a simulated HTTP 429 succeeded. Repeated builds, reopen, rejection, refresh, unsaved navigation, profile isolation and stale edits were checked. |
| Private projects and MCP | Two temporary Clerk accounts exercised owner isolation, saved revisions, rejected unapproved changes and deletion. An SDK client exercised all five tools on text and saved data. Revocation stopped subsequent reads. |

These checks use synthetic data. The main browser journeys ran in Chrome at 1440 × 900 and 375 × 812. Private account checks used a local development instance. The fixtures establish behaviour for those cases. They do not measure general OCR accuracy or user satisfaction.

## Roadmap

| Order | Next work | Release check |
| --- | --- | --- |
| 1 · Evidence | Let reviewers correct uncertain OCR beside the original scan. Expand language coverage in stages. | Check corrected prices, dates and citations against labelled documents for each language. |
| 2 · Hosting | Configure an owned production domain, Clerk and managed libSQL storage. | Test isolation, grant revocation, deletion and recovery from a database backup in the hosted environment. |
| 3 · Collaboration | Add version history and separate owner and reviewer roles. | Reproduce prior scope from a saved version and verify that a read-only reviewer cannot change it. |

Adit Jain used AI assistance for design, implementation, testing and documentation.
