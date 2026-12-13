# Motion and navigation

Motion helps the reviewer follow a selection from the request to its evidence. Each action also works with a still interface.

## Landing page

The [annotated request](../src/components/landing/ExampleLedger.tsx) highlights the original wording when a visitor chooses **Confirmed**, **Unclear** or **Excluded**. Buttons, keyboard input and horizontal swipes move between annotations. **Use sample** fills the request field and moves focus there.

The [stage tour](../src/components/landing/StageTour.tsx) shares the [workspace stage order](../src/lib/stages.ts). On wide, tall screens the paper stays in view as native scrolling advances or reverses the tour. At widths below 900 px or heights below 610 px the steps stack. **Pause motion** leaves direct selection available.

**Add files** starts browser extraction. File and page progress belong beside the input. Keep the cancel action reachable and show extraction errors before submission. **Analyse request** hands the validated text and extracted sources to the workspace once. A storage failure leaves the form available.

## Workspace

| Action | Expected feedback |
| --- | --- |
| Start analysis | [Stream progress](../src/components/workspace/AnalyseProgress.tsx) announces the current stage and shows a partial ledger while the final analysis is pending. |
| Select a requirement | Highlight the original excerpt. **Matching excerpts** changes the citation. **Back to ledger** returns to the selected row. |
| Choose **Answer in Resolve** | Move focus to the matching term’s answer field. Avoid making the user search for the same decision twice. |
| Change stage | Update the URL and focus the new work area. Browser Back and Forward follow stage history. Short displays release sticky controls to protect reading space. |
| Save a private project | Keep the save state next to the project name. Cancelling a scope replacement leaves the edits open. The MCP dialog returns focus to its trigger when closed. |
| Copy, confirm or download | [Feedback buttons](../src/components/FeedbackButton.tsx) keep the target in place while the icon and label change. Leave failed actions available for retry. |

## Check before release

Run the [browser checks](PROGRESS.md#browser-checks). The narrow viewport requests reduced motion. Also try the landing page with motion paused and navigate with Tab. Confirm that a visible focus indicator, a text label and an operable control remain available without animation or sound.

[Interface tokens](../DESIGN.md) · [Landing styles](../src/app/styles/landing.css) · [Workspace styles](../src/app/styles/workspace.css)
