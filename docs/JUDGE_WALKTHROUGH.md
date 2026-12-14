# Judge walkthrough

[Live app](https://briefready-tan.vercel.app) · [Demo files (ZIP)](demo/briefready-sources.zip) · [Final product report](BriefReady_aditjain2005_Final_Product.pdf) · [Submission guide](FINAL_SUBMISSION.md)

**The decision to watch** is whether a freelancer can accept a budget revision without silently accepting a different deposit, launch date or dashboard requirement.

Use a private window with browser storage enabled. Starting a request from the landing page replaces the guest draft. Named projects remain separate.

## Quick run without setup

1. [Watch the pitch](https://briefready-tan.vercel.app/pitch) or [start the guided demo](https://briefready-tan.vercel.app/demo). The demo extracts the four files, including English OCR. It leaves your own draft alone.
2. Choose **Check budget**, then **Trace contact form**. Switch between the three matching excerpts. Open **Review risks → Agreement summary** and select **Deposit**. Both percentages need a decision.
3. Select **Answer in Resolve**, enter `35%` and apply it. The budget stays at $7,500. The dashboard is still disputed.
4. In **Protect**, select **Add a sample revision → Compare scope**. Check the proposed login before adopting anything.
5. In the [MCP guide](https://briefready-tan.vercel.app/docs/mcp) choose **Run all 5 tools** to see responses from the public server.

**Refreshing the demo restarts it.** For persistence, file ordering and export checks, use the regular workspace below.

## 1. Bring four sources together

Extract the ZIP. On the landing page, choose **Add files**. Add the four files below in order, one at a time if needed. Use **Move earlier** to correct the order. Leave **Revision of earlier sources** unchecked. The screenshot contains its own revision wording.

| File | Evidence to check |
| --- | --- |
| `proposal.pdf` | The dashboard is requested on page 1. Page 2 quotes a $5,000 budget and 25% deposit. |
| `scope.docx` | Page 1 repeats the contact form. Page 2 excludes the dashboard, gives May 12 and asks for 40%. |
| `chat.png` | The screenshot says “Revised budget is $7500.” |
| `scan.pdf` | The first page combines selectable payment terms with a scanned June 20 deadline. The second mentions separately billed maintenance. |

Expand a file to check the extracted wording. Choose **Analyse request** and wait for **Requirement ledger**. Both `hybrid` and `rules-only` support this example.

## 2. Distinguish agreement, revision and conflict

- Select **Contact form**. Use **Matching excerpts** to move between the proposal, Word document and screenshot. The same words should be highlighted three times.
- Choose **Back to ledger**. Filter by **Superseded** to find the original $5,000 quote. The $7,500 revision is confirmed. Restore the filter to **All statuses**.
- Open **Deposit** in the **Commercial risk radar**. Both percentages have page references and the question has priority P1. The two dates and opposing dashboard instructions are separate project conflicts.

## 3. Answer only what the client settled

Choose **Answer in Resolve**. Enter `35%` for the deposit and `Launch by June 20.` for the date conflict. Leave the dashboard unanswered. Choose **Apply answers** and reload.

The deadline should be June 20 and the deposit should be 35%. Earlier wording remains traceable. The dashboard stays open. Return to **Analyse** and run the same request again. Check that both answers survive. In **Resolve**, use **Compose client message** to review the remaining questions before copying them.

## 4. Inspect the handoff

Choose **Continue to Brief**. Expand **Commercial review**, then choose **Build proposed criteria**. Confirm or reject a proposal. Build the criteria again and check that your decision survives. Choose **Reopen** to reconsider it.

Under **Work pack**, choose **Refresh from Confirmed** and **Download Markdown**. Find the contact form task, its requirement ID and the supporting quote.

Export **PDF**, **DOCX** or **TXT**. Look for the 35% decision and the source references. Check that the dashboard has not become an agreed deliverable. A disputed section can still say **To be confirmed**.

## 5. Compare without replacing the draft

Choose **Continue to Protect**, then **Sign scope** and **Verify**. This checks the confirmed ledger against a saved fingerprint. It does not establish who approved the work.

Keep the reviewed baseline. In **Revised**, paste the following text and choose **Compare scope**.

```text
Build a website with a contact form. Budget is $7500.
```

Inspect the removed items. The old $5,000 figure should not reappear as a new change. Choose **Dismiss comparison and keep current scope**. Adopting the replacement instead clears the attachments, replies and snapshot after confirmation.

## Short demo without files

In a fresh window, paste the request below and choose **Analyse request**.

```text
Build a website with a contact form. Budget $5900. Launch by June 20. Payment terms are net 30. Deposit 25%. Deposit 40%. Two revision rounds included. No ongoing maintenance. Client owns the final work.
```

Expect **five open commercial terms**. Use **Answer in Resolve** on Deposit. Enter `35%` for Deposit and `TBD` for Cancellation, then apply. Four terms stay open, including cancellation. The project readiness score stays the same.

## Reopen the brief on the public site

1. From the workspace, follow **Projects** to the [browser library](https://briefready-tan.vercel.app/projects). Enter a name, tick **Copy my browser draft** and select **Create project**.
2. Edit the name or a section under **Brief**, choose **Save changes**, then reload. Select **My projects** to reopen the copy or **Browser draft** to return to the original.
3. Open **MCP docs**. The [interactive guide](https://briefready-tan.vercel.app/docs/mcp) opens in a separate tab. Only the local private workspace can issue a token for a saved project.

## Optional local demonstration of private projects

1. Follow the [Clerk setup](../README.md#save-a-private-project) and run the paste-only case locally. Select **Projects**, sign in, name the project and tick **Copy my browser draft**.
2. Edit a brief section, choose **Save changes**, reload and verify the edit. Return to **My projects** and open **Browser draft** to check that the original is separate.
3. Reopen the saved project and choose **MCP → Allow read access**. Follow the [client setup](../developer/connect.mdx) and call `briefready_get_questions` with `{"project":true}`. Revoke access and repeat the call. It should fail.
4. To see the five tools without signing in, run `npm run verify:mcp` from the checkout. The [automated connected test](../scripts/verify-projects.mjs) also checks isolation with a second account.

[Reproduce the checks locally](PROGRESS.md) · [What the statuses mean](../PRODUCT.md)
