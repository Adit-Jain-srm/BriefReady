# How BriefReady verifies a request

The server returns a complete analysis with rules alone. A configured model can propose additional requirements and questions. The same TypeScript engine checks the evidence in both modes. The reviewer controls which replies, edits and scope changes enter the draft.

[Source map](CONTEXT.md) · [Product behaviour](../PRODUCT.md) · [Verification](PROGRESS.md)

## Where data travels

```mermaid
flowchart TD
    Files["PDF, DOCX or image"] -->|Local extraction and OCR| UI["Browser workspace"]
    Text["Pasted request"] --> UI
    UI <-->|Autosave| Draft[("Guest draft")]
    UI <-->|Explicit save| Library[("Named browser projects")]
    UI -->|Text and pages| Server["Next.js analysis API"]
    Server -->|Result| UI
    Server -->|Original evidence| Core["TypeScript verification"]
    Server -.->|Masked text| Model["Optional provider"]
    Model -.->|Candidates| Restore["Server restores placeholders"]
    Restore --> Core
    Core -->|Analysis| Server
```

- [File readers](../src/lib/intake/extract.ts) use PDF.js, DOCX main-document XML and Tesseract. Worker files come from the same site. The original file bytes stay in the browser.
- The [intake schema](../src/core/domain/schemas.ts) validates JSON, including source order within each file, page limits and scan boundaries. [Evidence assembly](../src/core/evidence/sources.ts) puts the paste first, then the files in user order. Two newlines separate pages. Filenames remain metadata.
- [Masking](../src/server/privacy/redact.ts) targets email, phone and card-like patterns in provider requests. The server processes the original text. The provider may still receive identifying language. Keys stay on the server.
- The landing form uses `sessionStorage` for a one-time handoff. [Draft storage](../src/lib/storage.ts) persists the request, extracted passages, analysis and review state under `briefready:draft:v2` in `localStorage`. A private project uses the same workspace reducer with a separate initial draft. It skips the landing handoff and guest autosave. Copying the guest draft is an explicit action.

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
    API-->>UI: Validated final result
```

The [stream generator](../src/server/usecases/analyze-stream.ts) emits progress and short previews before the final result. The [JSON handler](../src/server/usecases/analyze.ts) consumes the same generator and discards intermediate events. A preview is incomplete. Only a terminal `result` represents a successful analysis.

Azure can attempt to repair unverifiable quotes before merge. **Recover unused clauses** requests a further proposal on up to 20 uncovered clauses after successful hybrid analysis. The server masks that subset separately and verifies the merged result again. Commercial evidence counts toward coverage. Missing credentials, forced rules mode or a failed proposal leave the rules result available. Invalid input still produces an error.

## What counts as evidence

1. **Locate the words.** [Quote verification](../src/core/evidence/verify-quote.ts) checks the source. Offsets are zero-based UTF-16 indices with an exclusive end. A valid span satisfies `text.slice(start, end) === quote`. The browser translates these into page coordinates. Missing items carry no invented excerpt.
2. **Check the meaning.** [Merge](../src/core/merge/index.ts) checks whether the quote supports the title, applies semantic and negation rules and rejects detected instruction spans. A model-only confirmation is demoted. A vague modifier can remain unclear while the requested feature is confirmed.
3. **Reconcile sources.** [File analysis](../src/core/evidence/reconcile.ts) verifies clauses within their own page or scan region. Agreement adds excerpts to a claim. Incompatible active claims stay unclear. An explicit, supported revision can retire the earlier value and link it through `superseded_by`. OCR confidence below 65 makes the affected observation unclear. A weak scan does not lower confidence in selectable text on the same page.
4. **Preserve replies.** [Reply handling](../src/core/reply/apply.ts) binds answers to question IDs. A supported client reply can resolve a disputed value. A manually selected conflict side has separate provenance. A commercial answer is stored against its term and cannot establish a project requirement.

## What each output measures

| Output | Derivation |
| --- | --- |
| [Project readiness](../src/core/readiness/score.ts) | Weighted share of ten gap categories covered by confirmed or excluded decisions. Scores below 40 are not ready, 40 to 74 need clarification and 75 or above are ready to plan. |
| [Commercial review](../src/core/commercial/evaluate.ts) | Recomputed from the evidence and term-specific answers. Open questions come first, then priority, then conflicts and review flags within the same priority. |
| [Brief](../src/core/artifacts/brief.ts) | Confirmed work and labelled exclusions populate sections. An open conflict blocks its section. Acceptance suggestions and manual edits remain distinct from source claims. |
| [Fingerprint](../src/core/snapshot/canonicalize.ts) | SHA-256 over sorted confirmed rows using claim key, category, title, polarity, source quote and intent. IDs, timestamps, offsets, edits to brief prose and commercial answers are outside the hash. |
| [Comparison](../src/server/usecases/compare.ts) | A reviewed baseline carries file history or applied replies, including replies to pasted text. An identical revision reuses reviewed evidence. Changed text goes through analysis before the claim-level diff and impact assessment. A provider mismatch triggers a rules comparison to limit artificial drift. |

When the user retries unchanged evidence, the [workspace](../src/components/workspace/workspace-state.ts) checks that the result retains the submitted replies, restores commercial answers and maps provisional choices back to matching alternatives. An unchanged ledger keeps edited sections, tasks and the fingerprint. [Rebuilding criteria](../src/server/usecases/acceptance.ts) preserves a decision only while its supporting evidence still matches. **Reopen** returns a reviewed criterion to proposed status.

## Project navigation and storage

A pasted request with multiple budget amounts gets a text source page so that the same reconciliation as file intake can preserve conflicting or superseded quotes. Replies keep their own provenance. Later-phase features stay outside confirmed tasks and fingerprints. [Regression cases](../tests/intake/round3.test.ts) cover amounts and intent across inputs.

The homepage and workspace link to [Projects](https://briefready-tan.vercel.app/projects) and the [MCP guide](https://briefready-tan.vercel.app/docs/mcp). The guide opens in another tab. The [legacy redirect](../next.config.ts) forwards `/app/projects` to `/projects` with the project ID and stage intact.

| Entry point | Persistence | Boundary |
| --- | --- | --- |
| `/app` | `localStorage` guest draft | Replaced on a new landing handoff. Clear removes this draft only. |
| `/projects` on the public site, or `/projects?storage=browser` locally | [IndexedDB](../src/lib/browser-projects.ts) in this browser profile | Explicit saves. Anyone using the profile can open the projects. No Clerk session, project API call or assistant grant is needed for storage. |
| `/projects` on a Clerk-configured local server | [SQLite via libSQL](../src/server/projects/store.ts) | One signed-in owner, with explicit grants for assistant reads. |

The [library](../src/components/projects/ProjectSpace.tsx) opens a separate workspace for each project. A user may copy the guest draft when creating a project. Subsequent edits never synchronise back to the guest draft. Browser saves check the expected revision and write the summary and draft in one IndexedDB transaction. Listing projects reads only summaries. A bookmark contains an ID, which cannot transfer a browser project to another profile.

Storage choice is separate from analysis. Analysing a browser project still sends text and page metadata to the analysis API. Original file bytes stay on the device. Browser projects can disappear when users clear site data or close a private window.

## Private projects and MCP

```mermaid
sequenceDiagram
    actor Owner as Reviewer
    participant UI as Private workspace
    participant API as Next.js
    participant DB as libSQL
    participant Tool as MCP server
    Owner->>UI: Save changes
    opt Confirmed scope differs
        UI->>Owner: Confirm replacement
        Owner->>UI: Approve or cancel before any write
    end
    opt Save approved
        UI->>API: Draft, session, revision and approved scope hash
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

- [Configuration](../src/server/projects/config.ts) gates the private page, controls and APIs. The [Clerk proxy](../src/proxy.ts) matches only the private page and project routes. The guest path needs neither Clerk nor a database. Vercel additionally requires a remote libSQL URL and token.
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

The [SDK server](../src/mcp/server.ts) exposes the same five read-only tools over two transports. [Streamable HTTP](../src/app/api/mcp/route.ts) accepts stateless JSON-RPC POSTs at `/api/mcp`. It restricts browser origins, caps requests at 256 KiB and applies a per-instance rate limit. Its tool schemas omit project access. The [interactive guide](https://briefready-tan.vercel.app/docs/mcp) uses the SDK against this route.

Local stdio can also read a granted snapshot. Text inputs go directly to `analyzeRequest` in the local process. A caller supplies either `request` or `project: true`. Comparison takes `revised` and either `baseline` or the connected project. There is no tool for writing, adopting, authorising or listing projects.

For a connected call the server uses a fixed origin and token from its private environment. The [context endpoint](../src/app/api/mcp/context/route.ts) is an internal HTTP bridge, distinct from the MCP transport. It checks the SHA-256 digest of a random 32-byte token and its one-hour expiry on every call. Rotation, revocation, saving and deletion end access. [Tool projections](../src/mcp/tools.ts) expose evidence, questions, gaps, comparisons or tasks. Quotes can contain sensitive text. Connect only a trusted client and review the [tool examples](../developer/tools.mdx).

## Guided demo and pitch

The [demo](../src/app/demo/DemoWorkspace.tsx) opens the sample ZIP using the normal extraction path and an isolated in-memory draft. It bypasses guest storage. Refreshing it restarts extraction. The [pitch](../src/app/pitch/page.tsx) plays the repository MP4 with captions generated from the SRT at build time.

## HTTP interface

The eight [analysis and export routes](../src/app/api) accept JSON via `POST`. Follow-up operations receive the analysis from the caller. The server validates the supplied shape and [rechecks evidence](../src/server/security/sanitize-analysis.ts) for scope-sensitive operations.

| Route | Request | Result |
| --- | --- | --- |
| `/api/analyze` | `request`, optional `sources` and `recover` | Full analysis as JSON |
| `/api/analyze/stream` | Same intake | Server-sent events named `stage`, `partial`, `result` or `error` |
| `/api/reply` | `analysis` with `answers`, `reply_text` or `choose_conflict` | Updated analysis and applicable answer outcomes |
| `/api/compose` | `analysis` and optional `question_ids` | Clarification message for review |
| `/api/acceptance` | `analysis`, action `build`, `confirm` or `reject`, optional `ids` and `criteria` | Proposed criteria or updated decisions |
| `/api/work-pack` | `analysis` | Tasks with requirement IDs and evidence |
| `/api/compare` | `baseline` as text or a file-backed analysis, `revised` as text | Both analyses, change report and impact |
| `/api/export` | `analysis`, `format` and optional planning data or `snapshotHash` | TXT, DOCX or PDF attachment |

For a local smoke test, run the following in the browser console on the app origin. Expect a mode, a contact-form requirement and two different deposit excerpts.

```js
const response = await fetch("/api/analyze", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    request: "Build a website with a contact form. Deposit 25%. Deposit 40%."
  })
})
const result = await response.json()
console.log(result.meta.mode, result.requirements, result.commercial.items[0])
```

The [request reader](../src/server/http/read-json.ts) rejects malformed JSON and applies per-instance limits to analysis, comparison, reply and export. Both analysis routes share a limit. A rate-limited request returns HTTP 429 with `Retry-After`. After streaming begins, read the terminal event to detect an analysis error.
