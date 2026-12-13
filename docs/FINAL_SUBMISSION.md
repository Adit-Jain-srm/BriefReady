# BriefReady · Final submission

**CodeCrafters India 2026** · Adit Jain · 13 December 2026

BriefReady helps a freelancer answer a practical question before quoting a job. When a proposal, a chat and a later document disagree, which instructions still stand? The reviewer can follow a decision back to the quoted words, ask for missing terms and export a brief that separates agreed work from open questions.

**[Open the product](https://briefready-tan.vercel.app)** · [Source repository](https://github.com/Adit-Jain-srm/BriefReady) · [Final product PDF](BriefReady_aditjain2005_Final_Product.pdf) · [Run locally](../README.md#run-locally)

## Reproduce a decision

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
| MCP and connected workspaces | Five read-only tools share the analysis engine. Clerk owners can persist projects, approve scope changes and grant temporary access to one saved version. | The public demo uses browser projects. Private sign-in runs on a [configured local server](../README.md#save-a-private-project). Hosted private storage and an owned sign-in domain remain planned. |

### Additional fixes

- The engine handles negated removals and revised dates more carefully. A provisional choice between conflicting excerpts stays provisional until evidence supports it.
- Repeating analysis on unchanged sources preserves applied answers. Criteria retain decisions when their evidence matches. A reviewer can reopen a decision.
- Deposit detection separates the project budget from the upfront payment. Cancellation fee conflicts retain both excerpts. An unrelated reply leaves the question open.
- The editor waits for the page to accept input so a paste during startup cannot be lost. Failed requests can be retried. The client limits waiting time and stops on the final stream message. Edited projects warn before navigation and stale saves cannot overwrite newer work.
- Private saves check supporting citations as well as the main claim. Comparing unchanged evidence in the workspace or through MCP retains the reviewed history.

## Feature inventory

| Area | User capabilities |
| --- | --- |
| Start and navigate | Try a sample, paste text or attach files. Move between Analyse, Resolve, Brief and Protect. Resume the autosaved guest draft. Use desktop or phone layouts with reduced motion support. |
| Intake | Combine up to eight PDF, DOCX, PNG, JPEG or WebP files with text. Inspect extraction, reorder files and identify revisions. [Input limits and privacy](../README.md#inputs-and-privacy) describe what reaches the server. |
| Analyse | Follow progress, filter the requirement ledger, check highlighted citations and OCR confidence, and inspect confirmed, excluded, unclear or superseded instructions. Review readiness, missing details, conflicts and unused clauses. Hybrid mode can retry uncovered clauses. |
| Commercial review | Inspect payment terms, deposits, milestones, revision limits, intellectual property, licensing, cancellation, handover and maintenance. Review supporting text, potential impact, priority and the question to ask. |
| Resolve | Review question priorities and dependencies, compose a client message, consider alternatives, record answers and check what remains open. |
| Brief and handoff | Edit brief sections, review exclusions, confirm, reject or reopen acceptance criteria and export PDF, DOCX or TXT. Generate and download a Markdown work pack with tasks, requirement IDs and quotes. |
| Protect | Record and verify a SHA-256 fingerprint of confirmed scope. Compare changed, added or removed work, review impact and explicitly adopt or cancel a replacement. The fingerprint excludes edited prose and commercial answers. Obtain client approval separately. |
| Projects | Start blank or copy a guest draft. Name, save, reopen and delete projects. Browser copies stay in one profile. Private projects add owner checks and revocable access. |
| Assistants | [Configure the MCP client](../developer/index.mdx) to analyse a request, inspect gaps, retrieve questions, compare revisions or get a work pack. A token expires within an hour and becomes invalid on save, replacement, revocation or deletion. |

## Technical implementation

1. **Browser.** The Next.js and React workspace runs PDF.js, DOCX XML extraction and Tesseract.js OCR. Original files stay on the device. The API receives extracted text, filenames and page metadata.
2. **Analysis.** TypeScript rules produce a preview. Optional Azure OpenAI or OpenAI-compatible proposals pass through quote, context and intent checks before they can affect the ledger. Selected identifiers are masked for provider calls. Sensitive text can remain. A provider failure leaves rules available.
3. **Review.** The shared engine reconciles requirements, evaluates commercial terms and derives questions. The final result drives brief sections, exports, scope comparison and tasks. Editing prose does not create verified evidence.
4. **Persistence.** The guest draft uses localStorage. IndexedDB stores named browser projects. Clearing site data removes those copies. Private workspaces use Clerk and SQLite via libSQL, with owner checks, evidence validation, revision checks and explicit approval for changed scope.
5. **Integration.** A separate MCP process communicates over standard input and output. It can run local analysis without a web server. A project grant reads one saved version through the server. The reviewer controls adoption in the app.

[Architecture, routes and data flow](ARCHITECTURE_HYBRID.md) · [Code map](../README.md#architecture-and-repository-map) · [MCP tool reference](../developer/tools.mdx)

## Verification

The 14 December review passed **312 tests across 46 files**, including 9 labelled fixtures and 2 evaluation harness checks. The 13 December PDF records the original 299 tests. The 13 additional cases cover instructions to keep or remove features and disputed commercial terms. The 11 evaluation checks also passed separately. Strict lint, TypeScript and the Next.js production build passed on Node.js 24. The [test record](PROGRESS.md) lists commands, setup and expected results.

| Journey | Observed result |
| --- | --- |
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
