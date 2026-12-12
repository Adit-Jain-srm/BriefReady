# BriefReady design system

## Direction

The landing page puts one marked-up client request under a desk light. Contour lines move in the distance, a folder supports the paper, and a handwritten note explains the selected quote. The workspace uses paper and ink, with colour reserved for actions, evidence and scope changes.

## Tokens

From `src/app/globals.css`:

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

## Dials

| Surface | Variance | Motion | Density |
|---|---|---|---|
| Landing `/` | 5 | 5 | 4 |
| Workspace `/app` | 4 | 3 | 5 |

## Motion

- The [landing tour](docs/MOTION_THESIS.md) pairs native scrolling and CSS sticky positioning. Keep the artwork reversible and the reading order intact on smaller screens.
- Give one control immediate feedback while work runs. On success, grow the existing button, wipe in the new colour and crossfade the icons. Preserve its position and keyboard target.
- Reduce feedback on the third use of a control and shorten repeat stage changes. Keep the active question fully legible when dimming nearby fields.
- Respect reduced motion and keep a pause control on the landing page. The sample supports keys, taps and horizontal swipes, with resistance at the first and last annotations.

## Interaction

- Visible `:focus-visible` rings (ink on paper)
- Minimum 44px touch targets for primary controls
- Empty / loading / error states required on every stage leaf
- Evidence pane is always available; original request spans are immutable
- Stage changes support browser Back and Forward. On small screens, selecting a ledger row focuses its source. **Back to ledger** returns focus to that row.
