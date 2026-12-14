# Reviewing a client request

BriefReady helps a freelancer or small delivery team decide what to quote, what to ask next and what has changed since the last discussion. The unit of review is a **requirement with evidence**. A single request can contain several decisions with different levels of certainty.

[Try a worked example](docs/JUDGE_WALKTHROUGH.md) · [Open the workspace](https://briefready-tan.vercel.app/app)

## Inputs and privacy

Paste text, attach files or combine them. The paste comes first. Order attachments from oldest to newest. Expand each file to inspect extracted text before starting analysis.

| Input | What to expect |
| --- | --- |
| Text | 12 to 20,000 characters when used alone. The paste is optional with files. |
| PDF | Selectable text and English OCR for scanned content. Native and scanned regions on a mixed page retain separate confidence handling. |
| DOCX | Main document text. Page references follow explicit or saved page breaks. A document with no breaks appears as one page. |
| PNG, JPEG, WebP | English text recognition. Describe purely visual requirements in words. Verify dates, prices and negations against the image. |
| Combined limits | Up to 8 files, 12 MB per file, 60 file pages and 60,000 characters including pasted text and separators. |

The browser reads the original files. The analysis server receives **extracted text, filenames and page metadata**. When a provider is enabled, the server masks detected email addresses, phone numbers and card-like numbers before sending text for proposals. Names and other sensitive content may remain. Remove confidential information before submitting it.

One guest draft, including extracted text and replies, lives in this browser. Use **Clear** to discard it. Clearing site data or closing a private session can also remove it. Export a copy before switching projects. Exports can contain original wording and filenames.

## Private projects and assistant access

The [four-file demo](https://briefready-tan.vercel.app/demo) is isolated from the guest draft. Refresh to run the example again. The [pitch](https://briefready-tan.vercel.app/pitch) follows the same case. The public [MCP guide](https://briefready-tan.vercel.app/docs/mcp) runs five read-only tools against text over Streamable HTTP. Only local stdio accepts saved-project grants.

The [public Projects page](https://briefready-tan.vercel.app/projects) saves named projects to IndexedDB in the current browser profile. Anyone using that profile can open them. The guest draft remains separate. Clearing site data removes both. The **MCP docs** link opens the [developer guide](https://briefready-tan.vercel.app/docs/mcp) in a new tab.

On a configured local server, **Projects** opens a separate Clerk sign-in. Choose **Browser projects** to use device storage without signing in. Start with a blank project or explicitly copy the guest draft, including its extracted text and replies. Each project has one owner. Private edits stay in the open tab until **Save changes**. Reanalyse changed inputs before saving. If the confirmed requirements differ, the app asks before replacing the saved version. Open a stale project again to see the latest version.

In a private project, **MCP** lets an owner grant read access to one saved analysis. Anyone holding the token can read its quotes, scope decisions, open questions and tasks for up to an hour. Saving any change, issuing another token, revoking access or deleting the project ends future reads. An assistant may retain data it already received. Only connect trusted clients.

Tools can compare a proposed request. The reviewer decides whether to adopt it in **Protect** and save it. See the [developer guide](developer/index.mdx) for local, text-only usage and [project access](developer/connect.mdx) for the connected path.

## Read the ledger

| State | Meaning | Example |
| --- | --- | --- |
| Confirmed | A concrete statement passed the evidence checks. | “Include a contact form.” |
| Unclear | A decision needs clarification. Conflicting statements and weak OCR can cause this. | “Launch quickly.” |
| Missing | A relevant category or detail has no supporting wording. | The form destination was never specified. |
| Excluded | The source explicitly rules out work. | “No admin dashboard.” |
| Superseded | A later decision explicitly replaces an earlier one. The old quote remains available. | The original $5,000 budget after a revision to $7,500. |

A repeated requirement can have several **Matching excerpts**. A later attachment alone carries no special authority. Only mark **Revision of earlier sources** when the document is intended to replace earlier decisions. Questions and tentative wording still require review.

## Two independent reviews

```mermaid
flowchart LR
    Reply["Client replies"] --> Date["Launch by June 20"]
    Reply --> Deposit["Deposit of 35%"]
    Date --> Ledger["Project ledger"]
    Deposit --> Terms["Commercial terms"]
    Ledger -->|Confirmed scope| Hash["Fingerprint"]
    Ledger --> Brief["Brief export"]
    Terms --> Brief
```

**Project readiness** measures coverage across ten scope areas. Confirmed and explicitly excluded areas earn weighted credit. Missing and unclear areas earn none. A score of 75 or higher means ready to plan under this rubric. A covered area may still have open details.

**Commercial risk radar** checks nine terms independently of the score. Select a term to read the source, possible impact and next question.

| Business decision | What to clarify |
| --- | --- |
| Payment terms, deposit, milestones | When is the balance due, what is payable up front and which events trigger invoices? |
| Revision limits, maintenance | How many rounds are included and who handles work after launch? |
| IP ownership, licensing | Who owns the deliverables and who pays for third-party rights? |
| Cancellation, handover | What is payable if the work stops and who delivers source files and access? |

**Missing**, **Unclear** and **Conflict** distinguish absent, insufficient and incompatible wording. **Review** flags explicit exposure such as unlimited revisions. **Stated** means the rules found a concrete decision. A caution can remain even after confirmation. Review unusual terms with the client.

## From questions to delivery

1. **Resolve** orders questions by priority and shows dependencies. **Copy commercial questions** includes all open terms. **Compose client message** can include up to three commercial questions. You choose what to send outside the app.
2. **Apply answers** preserves the distinction between project and commercial replies. A commercial-only answer leaves project readiness and confirmed scope unchanged. A placeholder such as `TBD` leaves the question open.
3. **Brief** separates confirmed work, exclusions and unresolved sections. Edit the wording, review proposed acceptance criteria and refresh tasks from confirmed work. A manual edit does not add evidence to the ledger. The brief downloads as TXT, DOCX or PDF. The work pack downloads as JSON or Markdown.
4. **Protect** records a SHA-256 fingerprint of confirmed requirements. A matching fingerprint says nothing about edits to commercial terms or brief prose. Compare the reviewed scope with new text before adopting it. Adoption resets replies and the snapshot and removes file attachments.

See the [architecture](docs/ARCHITECTURE_HYBRID.md) for evidence checks and the [verification record](docs/PROGRESS.md) for tested scenarios.
