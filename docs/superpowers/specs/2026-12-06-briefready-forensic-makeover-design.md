# BriefReady forensic makeover — design spec

> Historical proposal. See the [design system](../../../DESIGN.md) for current typography, surfaces and interaction rules.

**Date:** 2026-12-06  
**Status:** Approved in brainstorm; pending user review of this written spec  
**Approach:** Ceremony + tool (Approach 2)  
**Hard gate:** No implementation until this spec is reviewed and writing-plans produces an implementation plan

---

## 1. Intent

End-to-end visual and UX makeover of BriefReady for CodeCrafters Round 2: distinctive forensic / archive identity, dual-theme surfaces, high-spectacle landing, calm evidence-first workspace, and a clearer stage story — without changing the verification engine or API contracts.

**Principle (unchanged):** LLM proposes. Verification engine decides. User retains final control.

---

## 2. Locked decisions

| Decision | Choice |
|---|---|
| Brand scope | Full rebrand away from Minimal · Monochrome · Geist lock |
| Product IA | Keep stages + evidence; allow UX restructure |
| Mood | Forensic / archive (paper, stamps, quiet authority) |
| Theme | Dual — dark cinematic landing; light archival workspace |
| Motion | High spectacle on landing; calm in workspace |
| Color | Monochrome structure + red / green / purple accents |
| Purple owns | Brand / primary CTAs **and** Protect integrity |
| Green owns | Confirmed / verified evidence |
| Red owns | Conflict, risk, reject, drift alerts |
| Typography | Hybrid — serif on landing ceremony only; grotesque + mono in the tool |
| Sound | Full film bed on landing (ambient + UI); workspace soft cues only; mute + reduced-motion mute |
| Makeover strategy | Ceremony + tool (not skin-only, not product rethink) |

---

## 3. Product flow

Canonical stage order:

1. **Analyse** — Understand the request. Extract requirements, verify evidence, identify ambiguities and detect missing decisions.
2. **Resolve** — Ask the client questions, process replies, resolve conflicts and establish confirmed expectations.
3. **Brief** — Generate the editable project brief, deliverables checklist, acceptance criteria and traceable work pack.
4. **Protect** — Create a signed scope snapshot, compare future requests against the agreed baseline and identify scope changes and their impact.

**Rationale:** Protect follows Brief so the signed snapshot covers agreed scope (Confirmed → briefed), not a mid-flow baseline before expectations are settled.

**Evidence pane:** Persistent and immutable across all four stages — original request + verified spans never mutate when editing generated briefs or checklist.

**Deep links:** `/app?stage=analyse|resolve|brief|protect`. Invalid or missing stage → `analyse`.

**Navigation:** Stage rail remains navigable (not a hard wizard). Revisiting a stage does not lose edits or analysis.

---

## 4. Visual system

### 4.1 Surfaces

- **Landing `/`:** Dark forensic film (night archive).
- **Workspace `/app`:** Light paper case file (day archive).
- Same brand identity; lighting and density change at the route boundary via theme tokens.

### 4.2 Color semantics

| Token role | Use |
|---|---|
| Monochrome | Structure, hairlines, chrome, body text, paper/ink fields |
| Green | Confirmed / verified evidence |
| Red | Conflict, open risk, reject, scope-drift alerts |
| Purple | Brand mark, primary CTAs, Protect integrity (sign, fingerprint, signed state) |

Accents are semantic, not decorative. Do not introduce additional brand hues.

### 4.3 Typography

- **Landing:** Serif for hero and ceremony titles; mono for stamps, captions, metadata.
- **Workspace:** Grotesque for UI chrome and readable body; mono for IDs, hashes, stage labels, ledger ticks.
- Serif must not leak into dense tool chrome.

### 4.4 Motion

- **Landing dials:** High variance / high motion (award-page film energy) within forensic language (grain, stamps, ledger lines — not generic purple glow).
- **Workspace dials:** Calm transitions; no scroll-film spectacle inside the tool.
- **`prefers-reduced-motion`:** Static poster on landing; no ambient audio; workspace skips non-essential motion.

### 4.5 Sound

- **Landing:** Ambient bed + soft film/UI cues.
- **Workspace:** Soft cues on confirm, conflict, and analyse stage ticks only.
- Always provide mute. Reduced-motion implies silent.

---

## 5. Landing (`/`)

One full-bleed night composition:

- **BriefReady** as the hero-level brand signal (not nav-only).
- One promise line (vague → verified).
- One short supporting sentence.
- One purple primary CTA → `/app?stage=analyse`.

Constraints:

- No cards in the hero.
- No stat strips, schedule snippets, or floating badges/overlays on film media.
- Scroll film narrates the four stages in order: Analyse → Resolve → Brief → Protect.
- Ceremony hands off into the light workspace (theme flip at route edge).
- Reduced-motion: static poster + same CTA, silent.

---

## 6. Workspace (`/app`)

Light paper shell with:

- Stage rail: Analyse → Resolve → Brief → Protect.
- Persistent Evidence pane (immutable evidence; green / red / mono semantics).
- Stage leaves own presentation only; engine and APIs unchanged.

### Stage ownership (UI)

| Stage | Owns (presentation) |
|---|---|
| Analyse | Streaming progress ledger; requirements / gaps / missing decisions |
| Resolve | Questions, replies, conflicts → confirmed expectations |
| Brief | Editable brief, checklist, acceptance, work pack from Confirmed |
| Protect | Purple integrity: sign snapshot, fingerprint, compare vs baseline, impact |

---

## 7. Architecture & migration

### In scope

- Design tokens (dual theme), typography loading, global CSS.
- Landing film rewrite (GSAP or equivalent already used) + mute control.
- Workspace chrome restructure (rail, evidence styling, stage leaf presentation).
- Stage order rename/reorder across rail, deep links, draft stage field, marketing/judge copy that describes stage order.
- Soft SFX client module wired to landing ambient and workspace events.
- Copy aligned to the new stage story.

### Out of scope

- Core verification engine (`src/core`).
- API contracts and use-case semantics (`/api/analyze`, `/api/compare`, `/api/reply`, export AST meaning).
- Azure / provider selection logic.
- Changing Confirmed firewall rules.

### Stage migration rules

- Canonical enum / rail order becomes `analyse | resolve | brief | protect`.
- Update StageRail, `?stage=` parsing, draft `v2` stage validation, and any hard-coded old order copy (`Analyse → Protect → Resolve → Brief`) together.
- Bookmarks to `?stage=protect` still open Protect (valid stage).
- Default / invalid → `analyse`.
- Existing drafts keep analysis, replies, brief, snapshots; no data wipe — only rail order and labels change.
- Protect UI that previously assumed “baseline before resolve” must present as “sign after brief / compare later requests” without breaking existing snapshot/compare APIs.

### SFX module

- Small client-only module.
- Landing: ambient + cue hooks.
- Workspace: event hooks (confirm / conflict / analyse ticks).
- Gated by user mute + `prefers-reduced-motion`.

---

## 8. Verification (definition of done for the makeover)

1. Visual pass: `/` night film reads as BriefReady forensic brand in first viewport.
2. Visual pass: each workspace stage on light paper with correct rail order and evidence semantics.
3. Reduced-motion + mute paths verified (no forced audio/motion).
4. Deep-link matrix: all four stages + invalid → analyse.
5. Regression: analyse / resolve / brief / protect actions still call the same APIs and preserve draft data.
6. Judge walkthrough / CONTEXT stage-order mentions updated to the new sequence.
7. No engine or API contract changes in the makeover PR/wave.

---

## 9. Explicit non-goals

- Renaming the product.
- Adding new stages or removing Evidence.
- Skin-only token tweak without chrome/landing rewrite.
- Full product rethink (new metaphors that obscure Analyse → Resolve → Brief → Protect for judges).

---

## 10. Handoff

After user approval of this written spec → invoke **writing-plans** to produce the implementation plan → then execute via the design30 / makeover loop. No application code until that plan exists and execution is explicitly started.
