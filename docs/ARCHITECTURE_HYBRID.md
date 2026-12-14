# BriefReady architecture and implementation

[Live workspace](https://briefready-tan.vercel.app/app) · [Four-file demo](https://briefready-tan.vercel.app/demo) · [Try the MCP tools](https://briefready-tan.vercel.app/docs/mcp) · [Run locally](../README.md#run-locally)

## Technical summary

BriefReady turns a client conversation into a project brief a freelancer can check against the original wording. The browser reads documents and screenshots. A Next.js API combines the extracted text with pasted messages and streams a first pass back to the workspace. Azure OpenAI can suggest additional requirements. A shared TypeScript engine checks the evidence and decides which claims the brief can treat as confirmed.

The four workspace stages share one analysis. **Analyse** shows source quotes, scope gaps and commercial risks. **Resolve** ties client replies to specific questions. **Brief** turns the reviewed decisions into an editable brief and implementation tasks. **Protect** compares revisions and asks the reviewer before replacing the current scope.

The [public site](https://briefready-tan.vercel.app) runs on Vercel. It stores projects in the visitor’s browser and exposes five read-only Model Context Protocol (MCP) tools for text. A separate local configuration adds Clerk sign-in and private SQLite projects.

[Data flow](#where-data-travels) · [Models](#models-and-analysis-modes) · [Evidence](#what-counts-as-evidence) · [API reference](#http-interface) · [Storage](#project-navigation-and-storage) · [MCP](#mcp-transport)

## Where data travels

The web workspace and the five MCP tools share the same TypeScript rules. In the workspace, the server can also send masked text to a language model. Both paths check claims against the source before they can enter confirmed scope.

```mermaid
flowchart TD
    accTitle: BriefReady data flow
    accDescr: The workspace and read-only MCP tools share evidence checks. Reviewers approve scope changes in the workspace. An MCP client can read a private project only through local stdio with an owner grant.

    Files["PDF, DOCX and images"] -->|Browser extraction and English OCR| UI["React workspace"]
    Paste["Pasted request"] --> UI
    UI <-->|Guest autosave| Web["localStorage"]
    UI <-->|JSON, SSE and exports| API["Next.js API on Vercel"]

    Client["MCP client"] <-->|Streamable HTTP or local stdio| MCP["Five read-only tools"]
    API -->|Text and page details| Rules["Shared TypeScript rules"]
    MCP -->|Text only| Rules

    API -.->|Masked text| Model["Optional language model"]
    Model -.->|Proposals| Verify["Verify quotes, offsets and intent"]
    Rules --> Verify
    Verify --> Ledger["Reconcile claims and retain earlier quotes"]

    Ledger <-->|Questions and client replies| Radar["Scope gaps and nine commercial checks"]
    Ledger --> Compare["Compare scope and check fingerprint"]
    Ledger --> Brief["Brief, exports and confirmed tasks"]

    Compare -->|Reviewer approval| Save["Named project"]
    Brief -->|Save edits| Save
    Save <-->|Public site| Browser[("IndexedDB")]
    Save <-->|Private local setup| Private[("Clerk and SQLite")]
    Private -.->|Owner grants access| Read["Read one saved version via local stdio"]

    classDef key fill:#18553c,stroke:#529e78,color:#fff
    class UI,Ledger key
```

BriefReady checks each reply against the question it answers. **Only the reviewer can adopt a scope change.** The [public MCP endpoint](#mcp-transport) accepts text only. An owner can grant a local assistant read access to [one private project version](#private-projects-and-mcp).

See the [README repository map](../README.md#architecture-and-repository-map) for the code behind each step.

### Components and infrastructure

| Component | Responsibility and interface |
| --- | --- |
| [React 19 workspace](../src/components/workspace/WorkspaceStore.tsx) | A shared reducer tracks source order, selected evidence, analysis, replies and edits. The browser sends JSON to the same origin and consumes the [analysis stream](../src/lib/analyze-stream-client.ts). |
| [Next.js 16 App Router](../src/app/api) | Route handlers pass requests to [server use cases](../src/server/usecases). The streaming, export and public MCP routes explicitly use the Node.js runtime. Follow-up requests carry the analysis, so a public review needs no server-side project record. |
| [TypeScript engine](../src/core/pipeline/analyze.ts) | Builds the requirement ledger, checks coverage, scores readiness and evaluates commercial terms. The web API and MCP server import the same code. |
| [Document generation](../src/server/usecases/export.ts) | The server checks the submitted analysis and supporting evidence, then returns a TXT, [DOCX](../src/server/export/docx.ts) or [PDF](../src/server/export/pdf.ts) attachment. The [work pack panel](../src/components/workspace/WorkPackPanel.tsx) downloads JSON or Markdown in the browser. |
| [Build and deployment](../package.json) | The [asset script](../scripts/prepare-intake.mjs) runs before `npm run dev` and `npm run build`. It serves PDF and OCR workers, English language data and demo files from the app’s origin, and converts pitch captions from SRT to WebVTT. [Next.js configuration](../next.config.ts) keeps PDFKit and its font dependencies available at runtime. |

### What leaves the device

1. **Read the sources.** [File readers](../src/lib/intake/extract.ts) use PDF.js for selectable PDF text, DOCX XML for Word paragraphs and saved page breaks, and [Tesseract.js](../src/lib/intake/vision.ts) for English text in screenshots and scanned regions. Purely visual requirements need a written description.
2. **Send text and source details.** Original file bytes stay in the browser. The API receives pasted text, extracted passages, filenames, page references, revision flags and OCR confidence where available. The [intake schema](../src/core/domain/schemas.ts) validates the request. [Evidence assembly](../src/core/evidence/sources.ts) puts pasted text first, followed by files in the chosen order. Filenames remain metadata.
3. **Limit what reaches the model.** The server processes the original text. Before a provider call, it [masks](../src/server/privacy/redact.ts) email addresses, phone numbers and card-like patterns. Other identifying details can remain. Model credentials stay on the server.

The workspace accepts up to eight files, 12 MB each, and 60 file pages in total. Pasted text alone must contain 12 to 20,000 characters. With attachments, the combined evidence is limited to 60,000 characters including separators.

## Models and analysis modes

The [provider selector](../src/server/providers/index.ts) reads server configuration. Both language model adapters use the Chat Completions API and validate the returned JSON against the same [proposal schema](../src/server/providers/azure/schema.ts). The deployment selects the model at runtime. The repository does not pin a GPT version.

| Mode | Selection | Behaviour |
| --- | --- | --- |
| [Azure OpenAI](../src/server/providers/azure/client.ts) | Default provider, `LLM_PROVIDER=azure` | Uses the deployment named by `AZURE_OPENAI_DEPLOYMENT`. Azure can retry quotes that fail to match the source. |
| [OpenAI-compatible](../src/server/providers/openai-compatible.ts) | `LLM_PROVIDER=openai` | Sends the configured `OPENAI_MODEL` to the Chat Completions endpoint under `OPENAI_BASE_URL`. |
| Rules only | `BRIEFREADY_FORCE_RULES=1`, missing configuration or a failed proposal | Returns the rules analysis with its citations, gaps, questions and commercial report. MCP requests with standalone text use the rules engine directly. |

See [configuration examples](../.env.example) and [local setup](../README.md#configure-analysis). The returned `meta.mode` distinguishes `hybrid` from `rules-only`. Check `meta.provider_ok` alongside `meta.provider_id` to tell whether a provider succeeded.

## How the preview becomes a result

```mermaid
sequenceDiagram
    participant UI as Workspace
    participant API as Analysis stream
    participant Core as Rules and verification
    participant AI as Optional provider
    UI->>API: POST request and extracted sources
    API->>Core: Analyse original evidence
    Core-->>API: Rules result
    API-->>UI: Partial ledger preview
    opt Provider enabled and configured
        API->>AI: Masked request
        AI-->>API: Proposal or failure
    end
    alt Usable proposal
        API->>Core: Recheck candidates against original text
        Core-->>API: Hybrid result
    else No usable proposal
        API->>API: Retain rules result
    end
    opt Reanalysing unchanged sources with replies
        API->>Core: Replay saved answers by question
        Core-->>API: Updated decisions and evidence
    end
    API-->>UI: Validated final result
```

The [stream handler](../src/app/api/analyze/stream/route.ts) returns Server-Sent Events (SSE) over a POST request. The [pipeline](../src/server/usecases/analyze-stream.ts) emits progress and previews, restores masked values in the proposal, then checks candidates against the original source text. Zod validates the final `AnalysisResult`. Only a `result` event commits the analysis to the workspace. The [JSON handler](../src/server/usecases/analyze.ts) consumes the same generator and skips the previews.

**Recover unused clauses** runs a second pass on up to 20 uncovered passages after successful hybrid analysis. It masks the selected passages separately and verifies the merged result again. Reanalysis of unchanged evidence replays stored replies after the model calls, keeping earlier answers out of the proposal prompt.

## What counts as evidence

The hardest problem was distinguishing a revision from a contradiction. In the [four-file example](JUDGE_WALKTHROUGH.md), always trusting the later document would silently change the deposit from 25% to 40%. BriefReady evaluates each claim separately.

| Evidence from the demo | Decision | Reason |
| --- | --- | --- |
| Page 2 of `proposal.pdf` gives `$5,000`. The screenshot says `Revised budget is $7500.` | Confirm `$7,500` and keep the `$5,000` citation as superseded. | The client explicitly revised the budget. |
| The proposal requests a dashboard. Page 2 of `scope.docx` says “No admin dashboard.” | Leave the dashboard open. | Both files mention the feature but give opposing instructions. |
| The proposal specifies a 25% deposit and the Word file specifies 40%. | Ask for the deposit. A 35% reply resolves this term alone. | Neither document establishes which percentage replaces the other. |

1. **Locate the words.** [Quote verification](../src/core/evidence/verify-quote.ts) checks the source. Offsets are zero-based UTF-16 indices with an exclusive end. A valid span satisfies `text.slice(start, end) === quote`. The browser translates these into character positions within the page. Missing items carry no invented excerpt.
2. **Check the meaning.** [Merge](../src/core/merge/index.ts) checks whether the quote supports the title, applies semantic and negation rules and rejects detected instruction spans. A model suggestion alone cannot confirm a requirement. A vague modifier can remain unclear while the requested feature is confirmed.
3. **Reconcile sources.** [File analysis](../src/core/evidence/reconcile.ts) verifies clauses within their own page or scan region. Agreement adds excerpts to a claim. Incompatible active claims stay unclear. An explicit, supported revision can retire the earlier value and link it through `superseded_by`. OCR confidence below 65 makes the affected observation unclear. A weak scan does not lower confidence in selectable text on the same page.
4. **Preserve replies.** [Reply handling](../src/core/reply/apply.ts) binds answers to question IDs. A supported client reply can resolve a disputed value. A manually selected conflict side has separate provenance. A commercial answer is stored against its term and cannot establish a project requirement.

A pasted conversation with multiple prices gets its own source page so the same reconciler can preserve competing quotes. The [regression tests](../tests/intake/round3.test.ts) cover separate budgets, deposits, cancellation fees and future work.

## What each output measures

| Output | Derivation |
| --- | --- |
| [Project readiness](../src/core/readiness/score.ts) | Weighted share of ten gap categories covered by confirmed or excluded decisions. Scores below 40 are not ready, 40 to 74 need clarification and 75 or above are ready to plan. |
| [Clarification plan](../src/core/clarification/optimize.ts) | The planner uses dynamic programming to find the fewest questions projected to reach 75 points. If that target is out of reach, it maximises the projected score. A [dependency graph](../src/core/dependencies/graph.ts) orders open decisions. |
| [Commercial review](../src/core/commercial/evaluate.ts) | Checks nine terms separately from project readiness. These cover payment terms, deposits, milestones, revision limits, IP ownership, licensing, cancellation, handover and maintenance. Open terms carry evidence where available, a priority, an impact and a question. |
| [Brief](../src/core/artifacts/brief.ts) | Confirmed work and labelled exclusions populate sections. An open conflict blocks its section. Acceptance suggestions and manual edits remain distinct from source claims. |
| [Work pack](../src/core/work-pack/build.ts) | Each task cites the IDs and exact wording of confirmed deliverables, pages or features. Preferences, current-state descriptions and deferred work stay out of the implementation list. |
| [Fingerprint](../src/core/snapshot/canonicalize.ts) | SHA-256 over sorted confirmed rows using claim key, category, title, polarity, source quote and intent. IDs, timestamps, offsets, edits to brief prose and commercial answers are outside the hash. |
| [Comparison](../src/server/usecases/compare.ts) | A reviewed baseline carries file history or applied replies, including replies to pasted text. An identical revision reuses reviewed evidence. Changed text goes through analysis before the claim-level diff and impact assessment. If only one side used the model, the engine reruns that side with rules unless it carries reply evidence. This limits false differences caused by model availability. The reviewer chooses whether to adopt the revision. |

When the user retries unchanged evidence, the [workspace](../src/components/workspace/workspace-state.ts) checks that the result retains the submitted replies, restores commercial answers and maps provisional choices back to matching alternatives. An unchanged ledger keeps edited sections, tasks and the fingerprint. [Rebuilding criteria](../src/server/usecases/acceptance.ts) preserves a decision only while its supporting evidence still matches. **Reopen** returns a reviewed criterion to proposed status.

## HTTP interface

The eight [analysis and export routes](../src/app/api) accept JSON via `POST`. Follow-up operations receive the analysis from the caller. The server validates the supplied shape and [rechecks evidence](../src/server/security/sanitize-analysis.ts) for scope-sensitive operations.

| Route | Request | Result |
| --- | --- | --- |
| `/api/analyze` | `request`, optional `sources`, `recover` and `replies` for reanalysis | Full analysis as JSON |
| `/api/analyze/stream` | Same intake | Server-sent events named `stage`, `partial`, `result` or `error` |
| `/api/reply` | `analysis` with `answers`, `reply_text` or `choose_conflict` | Updated analysis and applicable answer outcomes |
| `/api/compose` | `analysis` and optional `question_ids` | Clarification message for review |
| `/api/acceptance` | `analysis`, action `build`, `confirm` or `reject`, optional `ids` and `criteria` | Proposed criteria or updated decisions |
| `/api/work-pack` | `analysis` | Tasks with requirement IDs and evidence |
| `/api/compare` | `baseline` as text or an analysis with source pages or reply evidence, `revised` as text | Both analyses, change report and impact |
| `/api/export` | `analysis`, `format`, optional `acceptance`, `workPack` and `snapshotHash` | TXT, DOCX or PDF attachment with `X-BriefReady-Fingerprint` header |

The [request reader](../src/server/http/read-json.ts) rejects malformed JSON and applies per-instance rate limits to analysis, comparison, reply and export. Both analysis routes share a limit. A rate-limited request returns HTTP 429 with `Retry-After`. After streaming begins, read the terminal event to detect an analysis error.

## Project navigation and storage

The landing form uses `sessionStorage` for a one-time handoff to the workspace. [Guest autosave](../src/lib/storage.ts) keeps the request, extracted passages, analysis and review state under `briefready:draft:v2`. The [project library](https://briefready-tan.vercel.app/projects) opens a separate draft for each saved project. The [legacy redirect](../next.config.ts) forwards `/app/projects` to `/projects` with the project ID and stage intact.

| Entry point | Persistence | Boundary |
| --- | --- | --- |
| `/app` | `localStorage` guest draft | Replaced on a new landing handoff. Clear removes this draft only. |
| `/projects` on the public site, or `/projects?storage=browser` locally | [IndexedDB](../src/lib/browser-projects.ts) in this browser profile | Explicit saves. Anyone using the profile can open the projects. No Clerk session, project API call or assistant grant is needed for storage. |
| `/projects` on a Clerk-configured local server | [SQLite via libSQL](../src/server/projects/store.ts) | One signed-in owner, with explicit grants for assistant reads. |

The [library](../src/components/projects/ProjectSpace.tsx) can copy the guest draft when creating a project. Subsequent edits never synchronise back to the guest draft. Browser saves check the expected revision and write the summary and draft in one IndexedDB transaction. Listing projects reads only summaries. A project bookmark works only in the browser profile that holds the saved data.

Storage choice is separate from analysis. Analysing a browser project still sends text and page metadata to the analysis API. Original file bytes stay on the device. Browser projects can disappear when users clear site data or close a private window.

## Private projects and MCP

This sequence applies to [locally configured private projects](../README.md#save-a-private-project). For the public integration, see [MCP transport](#mcp-transport).

```mermaid
sequenceDiagram
    actor Owner as Reviewer
    participant UI as Private workspace
    participant API as Next.js
    participant DB as libSQL
    participant Tool as Local MCP server
    Owner->>UI: Save changes
    opt Confirmed scope differs
        UI->>Owner: Confirm replacement
        Owner->>UI: Approve or cancel before any write
    end
    opt Save approved
        UI->>API: Draft, session, revision and any required approval
        API->>API: Check Clerk identity and replay evidence
        API->>DB: Match owner, project and revision
        DB-->>API: Advance revision and clear grant, or no match
        API-->>UI: Saved summary or conflict
    end
    Owner->>UI: Allow read access
    UI->>API: Request grant for saved version
    API->>DB: Store token digest and expiry
    API-->>UI: Return token once
    Owner->>Tool: Configure private client environment
    Tool->>API: Tool name and bearer token
    API->>DB: Check digest and expiry
    DB-->>API: Saved analysis if authorised
    API-->>Tool: Requested fields only
```

### Storage and ownership

- [Configuration](../src/server/projects/config.ts) gates the private page, controls and APIs. The [Clerk proxy](../src/proxy.ts) matches only the private page and project routes. The guest path works without Clerk or a database. The local database defaults to `file:briefready.db`. Enabling private projects on Vercel would also require a remote libSQL URL and token.
- [Project handlers](../src/server/projects/http.ts) derive the owner from Clerk and check `X-BriefReady-Session` against the active session. This prevents a tab opened before an account switch from saving into the new account. Project responses are private and uncached.
- [Save validation](../src/server/projects/validate.ts) checks source pages against the current input, verifies quote offsets and replays confirmed claims with the rules engine. It checks the fingerprint, rebuilds tasks and validates acceptance decisions. Edited prose cannot confirm a claim. The [save prompt](../src/components/projects/ProjectControls.tsx) compares canonical scope before sending the update. When it changes, approval sends the SHA-256 digest of that replacement as `approvedScope`. The server recomputes it from verified requirements and rejects missing or mismatched approval with 409. This guards against accidental writes. It does not prove client consent.
- [The store](../src/server/projects/store.ts) keeps one current draft per project. A conditional SQL update increments its revision and clears any read grant in the same statement. This prevents stale writes. The revision counter is not a history of recoverable drafts.

| Route | Operations | Access |
| --- | --- | --- |
| `/api/projects` | GET list, POST create | Signed-in owner |
| `/api/projects/[id]` | GET open, PUT save or rename, DELETE remove | Owner, current revision for writes |
| `/api/projects/[id]/access` | POST issue or replace a grant, DELETE revoke | Owner and current revision |
| `/api/mcp/context` | POST one tool request | Unexpired bearer token for one saved version |

Missing authentication returns 401 on enabled project routes. A changed session returns 403, an unknown or unowned project returns 404 and a stale revision returns 409. Writes accept JSON up to 3 MB. Without private configuration, the library uses browser storage, the private API returns 404 and the token bridge returns 401.

### MCP transport

The [MCP SDK server](../src/mcp/server.ts) exposes five read-only tools over two transports. [Streamable HTTP](../src/app/api/mcp/route.ts) accepts stateless JSON-RPC POSTs at `/api/mcp`. It restricts browser origins, caps requests at 256 KiB and applies a per-instance rate limit. Its tool schemas omit project access. The [interactive guide](https://briefready-tan.vercel.app/docs/mcp) uses the SDK against this route.

Both transports send standalone text directly to the rules engine, bypassing the optional model call. Each [tool](../src/mcp/tools.ts) returns only the fields needed for its task.

| Tool | Returns |
| --- | --- |
| `briefready_analyze` | Requirements with source quotes, decisions, conflicts and readiness |
| `briefready_get_gaps` | Missing requirements and open commercial risks |
| `briefready_get_questions` | Clarification plan, priorities and commercial questions |
| `briefready_compare` | Changes and their impact, without adopting the revision |
| `briefready_get_work_pack` | Tasks with requirement IDs and supporting quotes |

Running `npm run mcp` starts the [local server](../src/mcp/stdio.ts) over standard input and output (stdio). It can also read a saved project when the owner grants access. A caller supplies either `request` or `project: true`. Comparison takes `revised` and either `baseline` or the connected project. There is no tool for writing, adopting, authorising or listing projects.

For a connected call the server uses a fixed origin and token from its private environment. The [context endpoint](../src/app/api/mcp/context/route.ts) is an internal HTTP bridge, distinct from the MCP transport. It checks the SHA-256 digest of a random 32-byte token and its one-hour expiry on every call. Rotation, revocation, saving and deletion end access. Quotes can contain sensitive text. Connect only a trusted client and review the [tool examples](../developer/tools.mdx).

## Verify the implementation

- **Check the evidence.** Open the [guided demo](https://briefready-tan.vercel.app/demo). Choose **Check budget** to inspect the revision and **Trace contact form** to move between three matching excerpts. The [demo workspace](../src/app/demo/DemoWorkspace.tsx) extracts the sample files in memory. Refreshing restarts it without replacing the guest draft.
- **Check the integration.** Choose **Run all 5 tools** in the [MCP guide](https://briefready-tan.vercel.app/docs/mcp) and expand a response. The [pitch](https://briefready-tan.vercel.app/pitch) shows the separate private workflow.
- **Check the JSON API.** Run this example in the browser console on the app origin. Expect a confirmed contact form and a deposit conflict with two excerpts. The mode depends on provider availability.

```js
const response = await fetch("/api/analyze", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    request: "Build a website with a contact form. Deposit 25%. Deposit 40%."
  })
})
if (!response.ok) throw new Error(`Analysis failed (${response.status})`)
const result = await response.json()
const deposit = result.commercial.items.find(term => term.id === "deposit")
console.log(result.meta.mode, result.requirements, deposit)
```

[Source map](CONTEXT.md) · [Product behaviour](../PRODUCT.md) · [Verification commands](../README.md#verify-the-build) · [Release checks](PROGRESS.md)
