# BriefReady design system

## Direction

Minimal · Professional · Monochrome. Paper and ink. No purple SaaS. No decorative cards unless interaction needs a container.

## Tokens

From `src/app/globals.css`:

| Token | Light | Dark (`prefers-color-scheme`) |
|---|---|---|
| `--paper` | `#f7f7f5` | `#121212` |
| `--ink` | `#141414` | `#f2f2f0` |
| `--muted` | `#5c5c5c` | `#a3a3a3` |
| `--line` | `#d6d6d3` | `#2e2e2e` |
| `--surface` | `#ffffff` | `#1a1a1a` |
| `--radius` | `2px` | `2px` |

Status ink: Confirmed = ink, Unclear = muted, Missing = lighter mute.

## Typography

- **Sans:** Geist Sans — UI and body
- **Mono:** Geist Mono — quotes, hashes, offsets

## Dials

| Surface | Variance | Motion | Density |
|---|---|---|---|
| Landing `/` | 5 | 5 | 4 |
| Workspace `/app` | 4 | 3 | 5 |

## Motion

- **Landing only:** GSAP + ScrollTrigger film (see `docs/MOTION_THESIS.md`)
- **Workspace:** CSS/Tailwind transitions only — press, crossfade, highlight pulse
- **Reduced motion:** landing becomes a static resolved-ledger poster; workspace keeps instant state changes without flourish

## Interaction

- Visible `:focus-visible` rings (ink on paper)
- Minimum 44px touch targets for primary controls
- Empty / loading / error states required on every stage leaf
- Evidence pane is always available; original request spans are immutable
