# BriefReady design system

## Direction

The landing page shows one annotated request under a desk light. A handwritten note explains the selected quote. The workspace uses paper and ink, with colour reserved for actions, evidence and scope changes.

[See a file-backed review](docs/demo/analysis.png) · [Follow the workflow](docs/JUDGE_WALKTHROUGH.md)

## Private workspace

Keep **Projects** and **MCP docs** visible on the homepage and in the guest workspace. On narrow screens, use a second row so the primary workspace action and motion controls remain reachable. Label [browser storage](docs/demo/browser-projects.png) and [private storage](docs/demo/projects.png) explicitly.

Inside either type of project, keep the same four stages and show the name, save state and **Save changes** together. Open assistant access in a dialog only for signed-in private projects. Explain what the token reveals before issuing it and clear it on close.

## Tokens

The [shared stylesheet](src/app/globals.css) defines both themes.

| Token | Workspace | Landing |
|---|---|---|
| `--background` | `#f3efe6` | `#0b110f` |
| `--ink` | `#1a1814` | `#f5f4e9` |
| `--muted` | `#6b6458` | `#bcc4bb` |
| `--line` | `#d4cbb8` | `#425046` |
| `--surface` | `#fffdf8` | `#1a241f` |
| `--confirmed` | `#1f7a4d` | `#c5fa67` |
| `--radius` | `2px` | `2px` |

Every status carries a text label. The active ledger entry and its source passage also have distinct selection treatments.

## Typography

- Big Shoulders for display headings and the readiness score
- Karla for controls and body copy
- Caveat for the handwritten review note
- IBM Plex Mono for source text, hashes and offsets

## Information hierarchy

| Surface | Primary decision | Supporting detail |
| --- | --- | --- |
| [Intake](src/components/SourceIntake.tsx) | Which sources belong in the review, and in what order? | Filename, page count, extracted text, OCR confidence and revision flag |
| [Commercial radar](src/components/workspace/CommercialRadar.tsx) | Which business term should I discuss first? | Open count, P1 to P3 priority, status, competing quotes, impact and one question |
| [Requirement ledger](src/components/workspace/RequirementLedger.tsx) | Which work is confirmed? | Status filter, selected row, source excerpt and earlier decisions |
| [Source viewer](src/components/workspace/SourcePages.tsx) | Where did this claim come from? | Filename, page, character range and selector for repeated evidence |

Keep the project score and the count of unresolved commercial terms visually distinct. A reviewer should be able to spot a conflicting price or deposit without interpreting a chart. Use text for every status and priority. Retain the original quote even when the explanation is shorter.

## Motion

- The [landing tour](docs/MOTION_THESIS.md) pairs native scrolling and CSS sticky positioning. Keep the artwork reversible and the reading order intact on smaller screens.
- Give one control immediate feedback while work runs. On success, grow the existing button, wipe in the new colour and crossfade the icons. Preserve its position and keyboard target.
- Reduce feedback on the third use of a control and shorten repeat stage changes. Keep the active question fully legible when dimming nearby fields.
- Respect reduced motion and keep a pause control on the landing page. The sample supports keys, taps and horizontal swipes, with resistance at the first and last annotations.

## Interaction

- Visible `:focus-visible` rings (ink on paper)
- Minimum 44px touch targets for primary controls
- Empty / loading / error states required on every stage leaf
- Preserve source wording when editing brief sections. Keep source excerpts available during review.
- Stage changes support browser Back and Forward. On small screens, selecting a ledger row focuses its source. **Back to ledger** returns focus to that row.
