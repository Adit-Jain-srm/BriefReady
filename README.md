# BriefReady

**Turn scattered client requests into a brief you can check against the original words.**

A proposal asks for a 25% deposit. A later scope document says 40%. A screenshot raises the budget. BriefReady shows a freelancer which figure changed, which decision still needs an answer and where each came from.

[Open BriefReady](https://briefready-tan.vercel.app) · [Projects](https://briefready-tan.vercel.app/projects) · [MCP docs](https://briefready-mcp.mintlify.site/) · [Judge walkthrough](docs/JUDGE_WALKTHROUGH.md) · [Implementation brief (PDF)](docs/BriefReady_aditjain2005_Implementation.pdf) · [Architecture](docs/ARCHITECTURE_HYBRID.md)

![BriefReady shows the conflicting deposits on page 2 of both files alongside a highlighted contact form excerpt in the Word document.](docs/demo/analysis.png)

## Try the case above

1. Extract the [four sample files (ZIP)](docs/demo/briefready-sources.zip). In a private browser window, open the [live app](https://briefready-tan.vercel.app) and choose **Add files**. Add `proposal.pdf`, `scope.docx`, `chat.png` and `scan.pdf` in that order. Leave the revision boxes unchecked.
2. Choose **Analyse request**. In the ledger, select **Contact form** to see three matching excerpts. The screenshot explicitly revises the budget to **$7,500**. The original **$5,000** is still available under **Superseded**.
3. In **Commercial risk radar**, select **Deposit**. Compare the two page references, then choose **Answer in Resolve**. Enter `35%` and select **Apply answers**. The deposit is settled in the draft. The conflicting dashboard instructions still need a decision.

The [walkthrough](docs/JUDGE_WALKTHROUGH.md) includes a paste-only example, a scope change and the expected export.

## How it works

```mermaid
flowchart TD
    Files["PDF, DOCX, images"] -->|Browser extraction and OCR| Input["Request and source pages"]
    Paste["Pasted text"] --> Input
    Input --> Verify["Rules and quote verification"]
    Input -.->|Masked text| AI["Optional model"]
    AI -.->|Candidates| Verify
    Verify --> Ledger["Evidence ledger and commercial review"]
    Ledger -->|Reviewer resolves questions| Brief["Brief, tasks and scope comparison"]
    Brief -->|Autosave| Draft[("Guest draft")]
    Brief -->|Save in this browser| Device[("IndexedDB projects")]
    Brief -->|Owner confirms changes| Clerk["Clerk session and evidence check"]
    Clerk -->|Revision matches| DB[("Private project")]
    Client["Assistant"] -->|stdio| MCP["Five read-only MCP tools"]
    MCP -->|Text| Rules["Local rules and verification"]
    MCP -->|One-hour grant| API["Read saved analysis"]
    API -->|One project and revision| DB
```

| Stage | What the reviewer can check |
| --- | --- |
| Analyse | Inspect quotes, pages and OCR confidence. Compare the project readiness score with nine separate commercial terms. |
| Resolve | Prioritise questions, draft a client message and apply specific replies. Earlier evidence remains available. |
| Brief | Edit the brief, review proposed acceptance criteria and generate tasks linked to requirements. Download TXT, DOCX or PDF. |
| Protect | Fingerprint confirmed scope with SHA-256. Compare a revised request and inspect the impact before adopting it. |

Rules run on every analysis. An optional model proposes candidates. The engine checks the wording and context before assigning status. A model suggestion alone cannot confirm a requirement. A fingerprint checks for changes to the confirmed ledger. Client approval is a separate decision.

**Data boundary.** File reading and English OCR run in the browser. The app sends extracted text and source metadata to its server. In hybrid mode the configured provider receives text after targeted masking. Guest drafts stay in this browser. A private save includes extracted text, replies and review state. Use synthetic data for demos and review the [limits and privacy details](PRODUCT.md#inputs-and-privacy) before using client material.

## Reopen a project

Use **Projects** in the header of the homepage or workspace. Start blank or select **Copy my browser draft**. Give the project a name and choose **Create project**. **Save changes** keeps your edits. The app asks for confirmation before replacing confirmed scope.

| Where | What persists | Who can open it |
| --- | --- | --- |
| [Workspace](https://briefready-tan.vercel.app/app) | One draft, saved automatically | This browser profile |
| [Public projects](https://briefready-tan.vercel.app/projects) | Named projects in IndexedDB | This browser profile, including anyone sharing it |
| [Local private projects](http://localhost:3000/projects) | Named projects in SQLite with Clerk enabled | The signed-in owner |

Clearing site data removes browser projects. Download a copy for long-term storage. Private sign-in and assistant grants are enabled on the configured local server.

## Run locally

Use Node.js 24 and npm. No account, database or provider key is required for rules-only analysis.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). The development and build scripts prepare local PDF and OCR workers. The initial Next.js build fetches the fonts used by the app.

For hybrid analysis, copy [`.env.example`](.env.example) to `.env.local` in the repository root, configure one provider and restart the server. Keep credentials server-side. Set `BRIEFREADY_FORCE_RULES=1` to skip provider calls even when credentials are present.

## Save a private project

1. Put a Clerk development instance’s `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` in `.env.local`. Restart Next.js. Local storage defaults to the ignored SQLite file `briefready.db` and the app creates its table on first use.
2. Open [Projects](http://localhost:3000/projects), sign in and create a project. Copying a browser draft uploads its extracted text and review state. The original stays on the device.
3. Choose **Save changes** to keep edits. If confirmed scope changed, review the prompt. Cancelling keeps the previous saved version. A stale tab must reopen the project before writing.

To use browser storage on a configured local server, choose **Browser projects**. Only private projects can issue an assistant token.

## Connect an assistant

Run `npm run verify:mcp` to launch an SDK client and exercise the five read-only tools. Configure a stdio client to run `node --import tsx src/mcp/stdio.ts` in the repository root. Pasted requests use local rules without a running website or model key.

| Tool | Result |
| --- | --- |
| `briefready_analyze` | Requirements with status, quotes and conflicts |
| `briefready_get_gaps` | Missing scope and open commercial terms |
| `briefready_get_questions` | Prioritised questions and clarification plan |
| `briefready_compare` | Proposed changes and impact, without adopting them |
| `briefready_get_work_pack` | Tasks linked to confirmed requirements |

Try `briefready_get_gaps` with `{"request":"Build a contact form. Deposit 25%. Deposit 40%."}`. Look for the conflicting deposit. To use a saved private version, choose **MCP → Allow read access** in that project and set the two values in the client’s private environment. The token expires in one hour. Saving, deleting, revoking or replacing the token ends access sooner.

[Mintlify setup and tool examples](https://briefready-mcp.mintlify.site/) · [Guide source](developer/index.mdx) · [Access checks](docs/ARCHITECTURE_HYBRID.md#private-projects-and-mcp)

## Verify the build

```sh
npm test
npm run eval
npm run lint -- --max-warnings=0
npm run typecheck
npm run verify:mcp
npm run build
npm run verify:navigation
npm run verify:intake
npm run verify:commercial
```

With Clerk development keys configured at build time, also run `npm run verify:projects`. Browser checks require Chrome or `CHROME_PATH` and use port 4193 one at a time. See [verification results and live-provider checks](docs/PROGRESS.md) for the expected observations and evidence locations.

## Project guide

| Question | Start here |
| --- | --- |
| What shipped and how does it differ from the original plan? | [Submission narrative](docs/SUBMISSION_NARRATIVE.md) · [Design decisions](docs/RESEARCH_SYNTHESIS.md) |
| How do I interpret a result? | [Product guide](PRODUCT.md) |
| How does a claim reach the brief? | [Analysis flow and HTTP routes](docs/ARCHITECTURE_HYBRID.md) |
| Where do I change a feature? | [Source and test map](docs/CONTEXT.md) · [Interface design](DESIGN.md) · [Motion and navigation](docs/MOTION_THESIS.md) |

Built by Adit Jain for CodeCrafters India 2026. Significant AI coding assistance was used in design and implementation.
