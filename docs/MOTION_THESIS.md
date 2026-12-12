# Motion and navigation

1. A reviewer marks up a real request, one decision at a time.
2. The same sheet stays on a folder under a moving desk light.
3. Scrolling moves the highlighter from the requested feature to an unknown date, the brief and the excluded work. Scrolling back retraces those choices.
4. Submitting a request fills the control with ink and wipes the page into the workspace.
5. With motion off, the paper sits still. Its three annotations and every workflow step remain available.

## Landing page

The [sample](../src/components/landing/ExampleLedger.tsx) highlights the client’s exact words when a visitor chooses Confirmed, Unclear or Excluded. **Use sample** moves focus to the populated request field.

The [tour](../src/components/landing/StageTour.tsx) reads from the same [stage list](../src/lib/stages.ts) as the workspace. On larger displays, scroll progress moves through Analyse, Resolve, Brief and Protect. Visitors can reverse direction or skip directly to the request form. On phones and short screens the steps stack below the paper. When motion is paused, the reader controls the annotation directly.

Submitting a valid request stores it under `briefready:ceremony:request` for the workspace to consume once. If storage is blocked, the text remains available in the form.

## Workspace

[Workspace styles](../src/app/styles/workspace.css) handle the stage entrance, streaming preview and source highlight. Reduced motion disables transitions and animations. Stage changes focus the main content and return to the top. The stage rail stays visible as users scroll, except on short displays.

[Feedback buttons](../src/components/FeedbackButton.tsx) keep the original target in place while copy, acceptance, export and signature actions run. A successful operation changes the icon, fill and label. A failed operation leaves the control available for retry.
