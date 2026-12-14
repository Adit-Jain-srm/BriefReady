<p align="center">
  <a href="https://briefready-tan.vercel.app/demo"><img src="docs/demo/banner.jpg" width="100%" alt="BriefReady. Know the scope before you quote."></a>
</p>

<h1 align="center">BriefReady</h1>

<p align="center">
  <strong>Turn scattered client instructions into a brief you can defend.</strong>
</p>

<p align="center">
  <a href="#run-locally"><img src="docs/demo/runtime.svg" alt="Node.js 24"></a>
  <a href="#architecture-and-repository-map"><img src="docs/demo/framework.svg" alt="Next.js 16.5"></a>
  <a href="#verify-the-build"><img src="docs/demo/checks.svg" alt="346 tests passed"></a>
  <a href="https://briefready-tan.vercel.app/docs/mcp"><img src="docs/demo/tools.svg" alt="5 read-only MCP tools"></a>
</p>

<p align="center">
  <a href="https://briefready-tan.vercel.app"><b>Open BriefReady</b></a> ·
  <a href="https://briefready-tan.vercel.app/demo"><b>Try the four-file demo</b></a> ·
  <a href="https://briefready-tan.vercel.app/pitch"><b>Watch the pitch · 1:16</b></a> ·
  <a href="docs/BriefReady_aditjain2005_Final_Product.pdf"><b>Final product PDF</b></a>
</p>

## About

A proposal says $5,000. A screenshot raises the budget to $7,500. Two documents disagree on the deposit. A freelancer needs to know **what changed, what still needs a decision and where the client said it**.

BriefReady reconciles messages and files, links requirements to exact excerpts and drafts questions about unresolved terms. Once the client replies, export an editable brief, build tasks from confirmed work and compare the next request with the agreed scope.

[Workflow](#from-request-to-handoff) · [Inputs and privacy](#inputs-and-privacy) · [Run locally](#run-locally) · [MCP tools](#connect-an-assistant) · [Data flow](#architecture-and-repository-map) · [Verification](#verify-the-build) · [Roadmap](docs/FINAL_SUBMISSION.md#roadmap)

<p align="center">
  <a href="https://briefready-tan.vercel.app/pitch"><img src="docs/BriefReady_Pitch.jpg" width="640" alt="Play the 76-second walkthrough of the budget revision, risk radar, scope comparison and MCP tools"></a>
</p>
<p align="center">
  <a href="https://briefready-tan.vercel.app/film/briefready.mp4">Play MP4</a> ·
  <a href="docs/BriefReady_Pitch.mp4">Video in repository</a> ·
  <a href="docs/BriefReady_Pitch.srt">English captions</a> ·
  <a href="docs/JUDGE_WALKTHROUGH.md">Written walkthrough</a> ·
  <a href="docs/FINAL_SUBMISSION.md">Round 3 delivery</a>
</p>

## Review a sample project

[Start the four-file demo](https://briefready-tan.vercel.app/demo). It reads real files in the browser. Select **Check budget**, **Trace contact form** and **Review risks** to inspect the evidence. Refresh to restart the demo. Your own draft stays separate.

To repeat the same experiment with persistent changes, use the [sample archive](docs/demo/briefready-sources.zip).

1. Extract the ZIP. Open a fresh [workspace](https://briefready-tan.vercel.app/app) in a private browser window.
2. Choose **Add files** and add `proposal.pdf`, `scope.docx`, `chat.png` and `scan.pdf` in that order. Leave **Revision of earlier sources** unchecked.
3. Select **Analyse request**. Inspect the **Requirement ledger** and **Commercial risk radar**.

| Decision | Evidence | Expected result |
| --- | --- | --- |
| Budget | The proposal quotes USD 5,000. The screenshot revises it to USD 7,500. | The new amount is **Confirmed**. The original remains visible under **Superseded**. |
| Deposit | Page 2 of the proposal says 25%. Page 2 of the scope document says 40%. | **Conflict**. Both excerpts appear beside a question for the client. |
| Contact form | The proposal, scope document and screenshot agree. | One requirement has three **Matching excerpts**. |
| Dashboard | The proposal requests it and the scope document excludes it. | The requirement stays **Unclear** pending a decision. |

![The commercial risk radar compares the 25% and 40% deposits while the evidence panel highlights the contact form on page 1 of scope.docx.](docs/demo/analysis.png)

To simulate a client reply, select **Deposit → Answer in Resolve**, enter `35%` and choose **Apply answers**. The deposit is now settled in the draft. The dashboard still needs a decision. The [complete walkthrough](docs/JUDGE_WALKTHROUGH.md) also covers a text-only example, exports and a proposed scope change.

## From request to handoff

| Stage | Reviewer actions | Output |
| --- | --- | --- |
| **Analyse** | Inspect source excerpts, page references, OCR confidence, missing details and contradictions. | Requirement ledger, project readiness score and commercial risks |
| **Resolve** | Review prioritised questions, compose a client message and record replies. | Updated decisions and outstanding questions |
| **Brief** | Edit sections, confirm, reject or reopen acceptance criteria and generate tasks from confirmed work. | Brief in PDF, DOCX or TXT and a Markdown work pack with requirement IDs and quotes |
| **Protect** | Record a SHA-256 fingerprint of confirmed scope and compare a revised request before deciding whether to adopt it. | Change report with affected requirements and estimated impact |

### Interpreting the results

**Project readiness** measures how much of the scope has been decided. Confirmed and explicitly excluded categories earn weighted credit. Missing and unclear categories earn none. Scores below 40 indicate substantial gaps, 40–74 means clarification is needed and 75–100 means the project is ready to plan.

**Commercial risk** covers nine decisions independently of the score. A project can be ready to plan while payment or ownership terms remain open. The radar shows available evidence, potential impact and a prioritised question for each unresolved term.

| Area | Decisions to confirm |
| --- | --- |
| Payment terms, deposits and milestones | What is paid up front, which events trigger invoices and when is the balance due? |
| Revision limits and maintenance | How many feedback rounds are included and who handles work after launch? |
| Intellectual property and licensing | Who owns the deliverables and who obtains rights to third-party assets? |
| Cancellation and handover | What is owed if work stops and who transfers files, credentials and access? |

**Later work.** In a request like “Build a website with a contact form now and a dashboard in phase 2”, the dashboard appears under later work. It stays out of launch tasks until confirmed. An explicit price revision preserves both amounts. Two prices without a clear replacement instruction stay open. The engine preserves a range such as `$5,000 to $7,500` as a single excerpt for clarification. A choice between two deposits stays in the commercial review.

**Review before sending.** A confirmed requirement has passed automated evidence checks. A matching fingerprint verifies that confirmed scope is unchanged since the snapshot. Check dates, exclusions, fees and supporting excerpts against the originals, then obtain client approval separately.

## Inputs and privacy

| Source | Support and limits |
| --- | --- |
| Pasted text | 12–20,000 characters when used alone. Optional with attachments. |
| PDF | Selectable text and English optical character recognition (OCR) for scans, including pages with both types of content. |
| DOCX | Main document text. Page references follow explicit or saved page breaks. Without those breaks, the file appears as one page. |
| PNG, JPEG and WebP | English OCR. Describe requirements conveyed only by layout, diagrams or other visuals in words. |
| Combined request | Up to 8 files, 12 MB per file, 60 file pages and 60,000 characters including pasted text and separators. |

The browser reads the original files. The analysis API receives extracted text, filenames and page metadata. With hybrid analysis enabled, the server masks detected email addresses, phone numbers and card-like numbers before sending text to the configured model provider. Names and other sensitive details can remain. Remove confidential material before submitting a request or sharing an export.

### Where projects are saved

| Workspace | Storage | Save behaviour |
| --- | --- | --- |
| [Guest draft](https://briefready-tan.vercel.app/app) | One draft in browser `localStorage` | Autosaves. Starting a new request from the homepage replaces the draft. |
| [Browser projects](https://briefready-tan.vercel.app/projects) | Named projects in IndexedDB | Choose **Save changes** before leaving a project. Anyone using the same browser profile can open it. |
| [Private projects](#save-a-private-project) | SQLite on a locally configured server | The signed-in owner saves explicitly and confirms replacements of saved scope. |

The public site uses browser storage. To keep a named copy, open **Projects**, enter a name, select **Copy my browser draft** and choose **Create project**. The copy and guest draft are independent.

> **Keep a copy.** Reanalysing unchanged sources preserves applied replies. Changing the evidence can require a fresh review. Save named projects before leaving and export your brief before clearing browser data or closing a private session.

## Run locally

Use **Node.js 24** and **npm**. The default rules engine runs without an account, database setup or model credentials.

```sh
git clone https://github.com/Adit-Jain-srm/BriefReady.git
cd BriefReady
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). The development and build scripts prepare the PDF and OCR workers, sample archive and captioned video. The first build needs network access to fetch fonts.

### Configure analysis

Rules run on every request. In hybrid mode, an optional model proposes requirements. The engine checks the quoted wording and its context before assigning a status. A provider failure leaves the rules engine available.

For optional settings, copy [`.env.example`](.env.example) to `.env.local` in the repository root and restart the server after editing. Keep secrets out of version control.

| Mode | Environment settings |
| --- | --- |
| Rules only | Set `BRIEFREADY_FORCE_RULES=1` to disable provider calls even when credentials are present. |
| Azure OpenAI | Set `LLM_PROVIDER=azure`, `AZURE_OPENAI_API_KEY`, `AZURE_OPENAI_DEPLOYMENT` and either `AZURE_OPENAI_ENDPOINT` or `AZURE_OPENAI_BASE_URL`. |
| OpenAI-compatible endpoint | Set `LLM_PROVIDER=openai`, `OPENAI_MODEL`, `OPENAI_BASE_URL` and the endpoint’s `OPENAI_API_KEY` if required. |

### Save a private project

1. Add `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` from a Clerk development instance to `.env.local`. Restart Next.js.
2. Open [local Projects](http://localhost:3000/projects), sign in and create a project. The server creates the project table on first use in `briefready.db` by default.
3. Choose **Save changes** after editing. Review the confirmation prompt if scope changed. If another tab saved a newer version, reopen the project before editing further.

Copying a guest draft to a private project sends its extracted text, replies and review state to the server. To keep a project on the device instead, open [local browser projects](http://localhost:3000/projects?storage=browser).

## Connect an assistant

[Run all five tools in the public guide](https://briefready-tan.vercel.app/docs/mcp). Both Model Context Protocol (MCP) transports use the same rules and evidence checks.

| Connection | Setup | Data available |
| --- | --- | --- |
| Streamable HTTP | Enter `https://briefready-tan.vercel.app/api/mcp` in an MCP client. No key required. | Only the text you submit. Remove sensitive details first. |
| Local stdio | Run the command below from the checkout. | Text stays local. An optional, revocable grant can read one saved private project. |

From the repository root, run `npm run verify:mcp` to exercise all five tools. Configure a stdio client to launch `node --import tsx src/mcp/stdio.ts` with the repository root as its working directory. The [client setup guide](developer/index.mdx) includes a complete configuration.

| Tool | Returns |
| --- | --- |
| `briefready_analyze` | Requirements, statuses, source quotes, citations when available and conflicts |
| `briefready_get_gaps` | Readiness, missing scope and open commercial risks |
| `briefready_get_questions` | Prioritised clarification questions and a suggested plan |
| `briefready_compare` | Proposed scope changes and impact, leaving the saved version unchanged |
| `briefready_get_work_pack` | Implementation tasks with requirement IDs and evidence quotes |

Call `briefready_get_gaps` with the following arguments to reproduce a deposit conflict.

```json
{
  "request": "Build a website with a contact form. Deposit 25%. Deposit 40%."
}
```

For a saved private analysis **over local stdio**, choose **MCP → Allow read access**. Put `BRIEFREADY_ORIGIN` and `BRIEFREADY_PROJECT_TOKEN` in the client’s private environment. Use `{"project": true}` in place of `request`. For comparisons, supply `revised` alongside either `baseline` or `project: true`.

A token grants access to one saved project for up to one hour. Saving or deleting the project, replacing the token or revoking access ends future reads. A client can retain data already received. See [project access](developer/connect.mdx) and the [tool reference](developer/tools.mdx).

## Architecture and repository map

The Next.js application and MCP server share the same TypeScript analysis engine. The web workspace adds browser file extraction, streaming progress, project storage and document exports.

```mermaid
flowchart TD
    Files["PDF · DOCX · images"] --> Browser["Browser extraction and English OCR"]
    Browser -->|Text, file names and pages| API["Next.js analysis API"]
    Paste["Pasted request"] --> API
    API --> Rules["TypeScript rules"]
    API -.->|Optional masked text| Model["Model proposals"]
    Model -.-> Verify["Check quotes, offsets and intent"]
    MCP["MCP over HTTP or stdio"] -->|Text| Rules
    Rules --> Verify
    Verify --> Ledger["Reconcile evidence and preserve revisions"]
    Ledger --> Radar["Nine commercial checks and questions"]
    Radar -->|Client replies| Verify
    Ledger --> Brief["Reviewed brief, exports and confirmed tasks"]
    Ledger --> Compare["Scope fingerprint and comparison"]
    Compare -->|Reviewer approval| Save["Browser projects or local Clerk and SQLite"]
    Save -.->|Private grant, stdio only| Read["Read one saved analysis"]
```

The key design choice is where a suggestion becomes a requirement. A model can propose a claim. The engine checks its words and context against the source before the claim can enter confirmed scope. A later comparison remains a proposal until a reviewer adopts it.

| Location | Responsibility |
| --- | --- |
| [`src/app`](src/app) and [`src/components`](src/components) | Pages, HTTP routes, workspace stages and project controls |
| [`src/lib/intake`](src/lib/intake) | PDF.js extraction, Word document parsing and Tesseract.js OCR |
| [`src/core`](src/core) | Evidence reconciliation, commercial checks, clarification, scope comparison and work packs |
| [`src/server`](src/server) | Analysis streaming, provider adapters, export validation and private project storage |
| [`src/mcp`](src/mcp) | Shared MCP server, stdio entry point and tool responses. The [HTTP endpoint](src/app/api/mcp/route.ts) accepts text only. |
| [`tests`](tests) and [`scripts`](scripts) | Automated tests, evaluation cases, worker preparation and browser checks |

See the [architecture and HTTP interface](docs/ARCHITECTURE_HYBRID.md) for data flow and access checks, or the [source and test map](docs/CONTEXT.md) to locate a feature and its tests.

## Verify the build

```sh
npm test
npm run eval
npm run lint -- --max-warnings=0
npm run typecheck
npm run verify:mcp
npm run build
```

After building, run the browser checks one at a time. They use port `4193` and require Chrome or a `CHROME_PATH` pointing to its executable.

| Command | Coverage |
| --- | --- |
| `npm run verify:demo` | Video playback and captions, sample extraction, matching excerpts, deposit resolution, revision comparison, draft isolation and the live tool panel |
| `npm run verify:navigation` | Desktop and mobile navigation, browser storage and stale project edits |
| `npm run verify:intake` | File extraction, OCR, citations, replies, comparisons and exports |
| `npm run verify:commercial` | Risk questions, recorded answers, persistence and exported terms |
| `npm run verify:reliability` | Invalid requests and files, retry after rejection, repeated actions, reopened decisions and reloads |
| `npm run verify:projects` | Private project ownership, scope approval and MCP access. Configure Clerk development keys before building. This check creates and removes two test accounts. |

The 14 December 2026 run passed **346 tests in 47 files**, including the 11 evaluation checks. The badges record that run. [Inspect the verification record](docs/PROGRESS.md) for the fixtures, browser checks and known limits.

To check the public deployment with synthetic data, run these commands from a checkout with dependencies installed.

```sh
npm run verify:demo -- --public
npm run verify:navigation -- --public
npm run verify:mcp -- --http https://briefready-tan.vercel.app
```

## Further reading

- [Product guide](PRODUCT.md) and [worked example](docs/JUDGE_WALKTHROUGH.md)
- [Verification record](docs/PROGRESS.md) and [earlier implementation brief (PDF)](docs/BriefReady_aditjain2005_Implementation.pdf)
- [Design system](DESIGN.md), [interaction design](docs/MOTION_THESIS.md) and [research notes](docs/RESEARCH_SYNTHESIS.md)

**Topics** · `project-scoping` · `freelancing` · `requirements-engineering` · `document-processing` · `ocr` · `mcp-server` · `typescript` · `nextjs`

Built by Adit Jain for CodeCrafters India 2026.
