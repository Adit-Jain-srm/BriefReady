# BriefReady Forensic Makeover Implementation Plan

> Historical plan from 6 December 2026. The [design system](../../../DESIGN.md) and [navigation guide](../../MOTION_THESIS.md) describe the shipped interface.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebrand BriefReady as a dual-theme forensic archive (dark cinematic landing, light paper workspace) with stage order Analyse → Resolve → Brief → Protect, semantic red/green/purple accents, hybrid typography, high-spectacle landing film + SFX — without changing the verification engine or API contracts.

**Architecture:** Presentation-only makeover on Approach 2 (ceremony + tool). Shared stage catalog in `src/lib/stages.ts` drives rail, blurbs, and docs. CSS tokens split landing (`data-theme="landing"`) vs workspace (`data-theme="workspace"`). Existing GSAP `LandingFilm` and `src/lib/sfx.ts` are extended, not replaced with a new stack. Engine (`src/core`), APIs, and draft payload fields stay; only stage **order**, chrome, tokens, copy, and film change.

**Tech Stack:** Next.js 16, React 19, Tailwind 4 CSS variables, `next/font/google` (Newsreader + IBM Plex Sans + IBM Plex Mono), GSAP ScrollTrigger, Web Audio via `src/lib/sfx.ts`, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-06-briefready-forensic-makeover-design.md`

---

## File map

| File | Responsibility |
|---|---|
| `src/lib/stages.ts` | Canonical stage ids, order, labels, blurbs |
| `src/lib/storage.ts` | `workspaceStageSchema` enum (same ids; order is UI-only) |
| `src/lib/sfx.ts` | Ambient + confirm/conflict cues; mute helpers |
| `src/app/layout.tsx` | Load Newsreader / Plex fonts; CSS variables |
| `src/app/globals.css` | Dual-theme tokens; semantic colors; remove OS auto-dark for app chrome |
| `src/app/page.tsx` | Landing root — set `data-theme="landing"` wrapper if needed |
| `src/app/app/page.tsx` | Workspace route — `data-theme="workspace"` |
| `src/components/landing/LandingFilm.tsx` | Night film rewrite + mute + new stage story |
| `src/components/workspace/StageRail.tsx` | New order + blurbs from `stages.ts` |
| `src/components/workspace/WorkspaceShell.tsx` | Header brand, mute toggle, paper chrome |
| `src/components/workspace/EvidencePane.tsx` | Paper archive styling |
| `src/components/workspace/stages/*.tsx` | Semantic status colors; Protect copy for post-brief |
| `src/components/workspace/statusStyles.ts` | Shared status → class map (green/red/mono/purple) |
| `docs/CONTEXT.md`, `docs/JUDGE_WALKTHROUGH.md`, `docs/SUBMISSION_NARRATIVE.md` | Stage order copy |
| `tests/lib/stages.test.ts` | Order + parse contract |
| `tests/workspace/workflow.test.ts` | Keep parseStageParam coverage |

---

### Task 1: Canonical stage catalog + failing order test

**Files:**
- Create: `src/lib/stages.ts`
- Create: `tests/lib/stages.test.ts`
- Modify: `src/lib/storage.ts` (keep enum ids; no reorder needed in Zod)
- Modify: `tests/workspace/workflow.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// tests/lib/stages.test.ts
import { describe, expect, it } from "vitest";
import { WORKSPACE_STAGES, workspaceStageOrder } from "@/lib/stages";

describe("workspace stage catalog", () => {
  it("orders Analyse → Resolve → Brief → Protect", () => {
    expect(workspaceStageOrder()).toEqual([
      "analyse",
      "resolve",
      "brief",
      "protect",
    ]);
  });

  it("exposes four numbered blurbs matching the product story", () => {
    expect(WORKSPACE_STAGES.map((s) => s.id)).toEqual([
      "analyse",
      "resolve",
      "brief",
      "protect",
    ]);
    expect(WORKSPACE_STAGES[0]!.label).toBe("Analyse");
    expect(WORKSPACE_STAGES[1]!.label).toBe("Resolve");
    expect(WORKSPACE_STAGES[2]!.label).toBe("Brief");
    expect(WORKSPACE_STAGES[3]!.label).toBe("Protect");
    expect(WORKSPACE_STAGES[3]!.blurb.toLowerCase()).toMatch(/sign|snapshot|scope/);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/lib/stages.test.ts -v`  
Expected: FAIL — `Cannot find module '@/lib/stages'` or export missing.

- [ ] **Step 3: Write minimal implementation**

```ts
// src/lib/stages.ts
import type { WorkspaceStage } from "@/lib/storage";

export type StageMeta = {
  id: WorkspaceStage;
  num: string;
  label: string;
  blurb: string;
  summary: string;
};

/** Canonical UI order — Analyse → Resolve → Brief → Protect */
export const WORKSPACE_STAGES: readonly StageMeta[] = [
  {
    id: "analyse",
    num: "01",
    label: "Analyse",
    blurb: "Extract and verify",
    summary:
      "Understand the request. Extract requirements, verify evidence, identify ambiguities and detect missing decisions.",
  },
  {
    id: "resolve",
    num: "02",
    label: "Resolve",
    blurb: "Ask and confirm",
    summary:
      "Ask the client questions, process replies, resolve conflicts and establish confirmed expectations.",
  },
  {
    id: "brief",
    num: "03",
    label: "Brief",
    blurb: "Plan and deliver",
    summary:
      "Generate the editable project brief, deliverables checklist, acceptance criteria and traceable work pack.",
  },
  {
    id: "protect",
    num: "04",
    label: "Protect",
    blurb: "Sign and compare",
    summary:
      "Create a signed scope snapshot, compare future requests against the agreed baseline and identify scope changes and their impact.",
  },
] as const;

export function workspaceStageOrder(): WorkspaceStage[] {
  return WORKSPACE_STAGES.map((s) => s.id);
}
```

Keep `workspaceStageSchema` in `storage.ts` as the same four string literals (Zod enum order does not drive UI).

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/lib/stages.test.ts -v`  
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/stages.ts tests/lib/stages.test.ts
git commit -m "feat: add canonical Analyse→Resolve→Brief→Protect stage catalog"
```

---

### Task 2: Wire StageRail + docs to new order

**Files:**
- Modify: `src/components/workspace/StageRail.tsx`
- Modify: `docs/CONTEXT.md`
- Modify: `docs/JUDGE_WALKTHROUGH.md`
- Modify: `docs/SUBMISSION_NARRATIVE.md`
- Modify: `README.md` (if stage order mentioned)

- [ ] **Step 1: Write / extend failing assertion in workflow test**

```ts
// add to tests/workspace/workflow.test.ts
import { workspaceStageOrder } from "@/lib/stages";

it("canonical stage order is Analyse → Resolve → Brief → Protect", () => {
  expect(workspaceStageOrder()).toEqual([
    "analyse",
    "resolve",
    "brief",
    "protect",
  ]);
});
```

- [ ] **Step 2: Run to confirm catalog still passes; StageRail still hard-codes old order (visual debt)**

Run: `npx vitest run tests/workspace/workflow.test.ts -v`  
Expected: new assertion PASS (catalog exists); proceed to replace StageRail hard-code.

- [ ] **Step 3: Replace StageRail STAGES with import**

In `StageRail.tsx`, delete local `STAGES` array and:

```tsx
import { WORKSPACE_STAGES } from "@/lib/stages";

// use WORKSPACE_STAGES everywhere former STAGES was used
```

Update blurbs already defined in `stages.ts`. Numbers become 01 Analyse, 02 Resolve, 03 Brief, 04 Protect.

- [ ] **Step 4: Update judge/docs copy**

Replace every `Analyse → Protect → Resolve → Brief` with `Analyse → Resolve → Brief → Protect`.

Rewrite `docs/JUDGE_WALKTHROUGH.md` steps 2–5 to:

2. Analyse  
3. Resolve  
4. Brief  
5. Protect (sign after brief; compare later requests)

`docs/CONTEXT.md` stage rail line → new order.

- [ ] **Step 5: Commit**

```bash
git add src/components/workspace/StageRail.tsx docs/CONTEXT.md docs/JUDGE_WALKTHROUGH.md docs/SUBMISSION_NARRATIVE.md README.md tests/workspace/workflow.test.ts
git commit -m "feat: reorder stage rail to Analyse→Resolve→Brief→Protect"
```

---

### Task 3: Dual-theme tokens + fonts

**Files:**
- Modify: `src/app/layout.tsx`
- Modify: `src/app/globals.css`
- Modify: `src/app/page.tsx`
- Modify: `src/app/app/page.tsx`

- [ ] **Step 1: Swap fonts in layout**

```tsx
// src/app/layout.tsx
import { IBM_Plex_Mono, IBM_Plex_Sans, Newsreader } from "next/font/google";

const newsreader = Newsreader({
  variable: "--font-display",
  subsets: ["latin"],
  display: "swap",
});
const plexSans = IBM_Plex_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});
const plexMono = IBM_Plex_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
});

// html className includes all three variables
```

- [ ] **Step 2: Replace `:root` + remove OS auto-dark chrome in `globals.css`**

```css
:root {
  /* Semantic accents (shared) */
  --brand: #5b3d8f;          /* purple — CTA + Protect integrity */
  --confirmed: #1f7a4d;      /* green */
  --danger: #b42318;         /* red — conflict / drift */
  --radius: 2px;
}

html[data-theme="workspace"],
:root {
  --paper: #f3efe6;
  --ink: #1a1814;
  --muted: #6b6458;
  --line: #d4cbb8;
  --surface: #fffdf8;
  --background: var(--paper);
  --foreground: var(--ink);
}

html[data-theme="landing"] {
  --paper: #12100e;
  --ink: #f2ebe0;
  --muted: #a89f90;
  --line: #2a2620;
  --surface: #1a1714;
  --background: var(--paper);
  --foreground: var(--ink);
}

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-paper: var(--paper);
  --color-ink: var(--ink);
  --color-muted: var(--muted);
  --color-line: var(--line);
  --color-surface: var(--surface);
  --color-brand: var(--brand);
  --color-confirmed: var(--confirmed);
  --color-danger: var(--danger);
  --font-sans: var(--font-sans), ui-sans-serif, system-ui, sans-serif;
  --font-mono: var(--font-mono), ui-monospace, monospace;
  --font-display: var(--font-display), ui-serif, Georgia, serif;
}

/* DELETE the @media (prefers-color-scheme: dark) :root block — workspace stays light paper */
```

Body:

```css
body {
  background: var(--paper);
  color: var(--ink);
  font-family: var(--font-sans), ui-sans-serif, system-ui, sans-serif;
}

.font-display {
  font-family: var(--font-display), ui-serif, Georgia, serif;
}
```

- [ ] **Step 3: Set theme attribute on routes**

```tsx
// src/app/page.tsx
export default function Home() {
  return (
    <div data-theme="landing" className="min-h-full bg-paper text-ink">
      <LandingFilm />
    </div>
  );
}
```

Prefer setting on `<html>` from each route via a tiny client `ThemeRoot` **or** set `data-theme` on a full-viewport wrapper and scope CSS to `[data-theme=…]` (already done above). If wrapper approach: change selectors from `html[data-theme=…]` to `[data-theme=…]`.

```tsx
// src/app/app/page.tsx — wrap WorkspaceShell
<div data-theme="workspace" className="flex min-h-full flex-1 flex-col bg-paper text-ink">
  <WorkspaceShell />
</div>
```

Update `globals.css` selectors to `[data-theme="landing"]` / `[data-theme="workspace"]` (not only `html[…]`).

- [ ] **Step 4: Smoke typecheck**

Run: `npm run typecheck`  
Expected: PASS (font import names valid).

- [ ] **Step 5: Commit**

```bash
git add src/app/layout.tsx src/app/globals.css src/app/page.tsx src/app/app/page.tsx
git commit -m "feat: dual-theme forensic tokens and display/sans/mono fonts"
```

---

### Task 4: Semantic status styles + wire stages

**Files:**
- Create: `src/components/workspace/statusStyles.ts`
- Create: `tests/workspace/statusStyles.test.ts`
- Modify: requirement/status classNames in `AnalyseStage.tsx`, `ResolveStage.tsx`, `BriefStage.tsx`, `ProtectStage.tsx`, `AnalyseProgress.tsx` where statuses render
- Modify: `EvidencePane.tsx` paper styling; `mark-evidence` uses brand-neutral ink mix OK

- [ ] **Step 1: Failing test**

```ts
// tests/workspace/statusStyles.test.ts
import { describe, expect, it } from "vitest";
import { statusToneClass } from "@/components/workspace/statusStyles";

describe("statusToneClass", () => {
  it("maps confirmed → green, conflict → red, protect → brand", () => {
    expect(statusToneClass("confirmed")).toContain("text-confirmed");
    expect(statusToneClass("conflict")).toContain("text-danger");
    expect(statusToneClass("protect")).toContain("text-brand");
    expect(statusToneClass("unclear")).toContain("text-muted");
  });
});
```

- [ ] **Step 2: Run — expect fail**

Run: `npx vitest run tests/workspace/statusStyles.test.ts -v`

- [ ] **Step 3: Implement**

```ts
// src/components/workspace/statusStyles.ts
export type StatusTone =
  | "confirmed"
  | "conflict"
  | "unclear"
  | "missing"
  | "protect"
  | "neutral";

export function statusToneClass(tone: StatusTone): string {
  switch (tone) {
    case "confirmed":
      return "text-confirmed";
    case "conflict":
      return "text-danger";
    case "protect":
      return "text-brand";
    case "unclear":
    case "missing":
    case "neutral":
    default:
      return "text-muted";
  }
}

/** Map engine requirement status → tone */
export function requirementStatusTone(
  status: string,
): StatusTone {
  if (status === "confirmed") return "confirmed";
  if (status === "conflicted" || status === "excluded") return "conflict";
  if (status === "unclear") return "unclear";
  if (status === "missing") return "missing";
  return "neutral";
}
```

Ensure Tailwind sees `text-confirmed`, `text-danger`, `text-brand` via `@theme` colors from Task 3.

Replace hard-coded `text-ink` status labels for Confirmed/conflict with `statusToneClass(...)`.

Protect primary buttons / fingerprint labels: `text-brand` / `border-brand` / `bg-brand text-paper`.

- [ ] **Step 4: Tests pass**

Run: `npx vitest run tests/workspace/statusStyles.test.ts -v`  
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/components/workspace/statusStyles.ts tests/workspace/statusStyles.test.ts src/components/workspace/stages src/components/workspace/AnalyseProgress.tsx src/components/workspace/EvidencePane.tsx
git commit -m "feat: semantic green/red/purple status tones in workspace"
```

---

### Task 5: Expand SFX (ambient + confirm/conflict + mute API)

**Files:**
- Modify: `src/lib/sfx.ts`
- Create: `tests/lib/sfx.test.ts` (pure helpers only — enable flag + reduced-motion gate; mock `window`)
- Create: `src/components/SfxMuteToggle.tsx`

- [ ] **Step 1: Failing tests for mute defaults**

```ts
// tests/lib/sfx.test.ts
import { afterEach, describe, expect, it, vi } from "vitest";

describe("sfx gate", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it("is disabled when reduced-motion is set", async () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockReturnValue({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }),
    );
    const { isSfxEnabled, setSfxEnabled } = await import("@/lib/sfx");
    setSfxEnabled(true);
    expect(isSfxEnabled()).toBe(false);
  });
});
```

- [ ] **Step 2: Run — may already pass for existing gate; extend API**

Add to `sfx.ts`:

```ts
export function sfxConfirm(): void {
  playTones([
    { freq: 523, dur: 0.07, gain: 0.03, type: "sine" },
    { freq: 659, dur: 0.09, gain: 0.028, type: "sine" },
  ]);
}

export function sfxConflict(): void {
  playTones([{ freq: 196, dur: 0.16, gain: 0.032, type: "triangle" }]);
}

/** Soft brown-noise-ish bed using quiet detuned oscillators — stop via returned disposer */
export function startLandingAmbient(): () => void {
  if (!isSfxEnabled()) return () => undefined;
  const audio = getCtx();
  if (!audio) return () => undefined;
  void audio.resume().catch(() => undefined);
  const oscA = audio.createOscillator();
  const oscB = audio.createOscillator();
  const gain = audio.createGain();
  oscA.type = "sine";
  oscB.type = "sine";
  oscA.frequency.value = 55;
  oscB.frequency.value = 56.5;
  gain.gain.value = 0.012;
  oscA.connect(gain);
  oscB.connect(gain);
  gain.connect(audio.destination);
  oscA.start();
  oscB.start();
  return () => {
    try {
      oscA.stop();
      oscB.stop();
      oscA.disconnect();
      oscB.disconnect();
      gain.disconnect();
    } catch {
      /* already stopped */
    }
  };
}
```

Export `STORAGE_KEY` usage unchanged (`briefready:sfx:v1`). Spec: mute available; reduced-motion ⇒ silent (already).

- [ ] **Step 3: Mute toggle component**

```tsx
// src/components/SfxMuteToggle.tsx
"use client";
import { useEffect, useState } from "react";
import { isSfxEnabled, setSfxEnabled } from "@/lib/sfx";

export function SfxMuteToggle({ className }: { className?: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    setOn(isSfxEnabled());
  }, []);
  return (
    <button
      type="button"
      className={className}
      aria-pressed={on}
      onClick={() => {
        const next = !on;
        setSfxEnabled(next);
        setOn(next);
      }}
    >
      {on ? "Sound on" : "Sound off"}
    </button>
  );
}
```

Place on landing film header and workspace footer/header.

- [ ] **Step 4: Wire workspace cues**

- `WorkspaceStore` analyse stream stage advance → already `sfxStageTick` (keep).  
- On successful reply apply / confirm acceptance → `sfxConfirm()`.  
- On conflict banner / analyse error → `sfxConflict()` / existing `sfxAnalyseError()`.

- [ ] **Step 5: Commit**

```bash
git add src/lib/sfx.ts tests/lib/sfx.test.ts src/components/SfxMuteToggle.tsx src/components/workspace
git commit -m "feat: landing ambient and confirm/conflict SFX with mute toggle"
```

---

### Task 6: Workspace chrome (paper case file)

**Files:**
- Modify: `src/components/workspace/WorkspaceShell.tsx`
- Modify: `src/components/workspace/StageRail.tsx` (brand-active states using `--brand` for Protect active optional; active stage uses ink playhead)
- Modify: `src/app/globals.css` (workspace-stage-enter calm only)

- [ ] **Step 1: Restyle shell header**

```tsx
// Header brand block — grotesque, not serif
<p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
  BriefReady · case file
</p>
<h1 className="text-lg font-semibold tracking-tight md:text-xl">
  From vague requests to verified expectations
</h1>
```

Add `<SfxMuteToggle className="…" />` near Clear.

Primary CTAs across stages that start work (Analyse request, Apply answers, Export): `bg-brand text-paper border-brand` — not black ink fills.

- [ ] **Step 2: Evidence aside**

Label as “Evidence archive”; mono caption; pane uses `bg-surface border-line` paper.

- [ ] **Step 3: Protect stage copy**

Lead with post-brief framing:

```tsx
<p className="text-sm text-muted">
  Sign the agreed scope after Brief. Compare future requests against the
  signed baseline to surface drift and impact.
</p>
```

Fingerprint / Sign controls use `text-brand` / `border-brand`. Drift rows use `text-danger`.

- [ ] **Step 4: Manual visual check list (no automated UI test)**

- `/app?stage=analyse|resolve|brief|protect` each loads  
- Invalid `?stage=nope` → analyse  
- Light paper background even if OS is dark  

- [ ] **Step 5: Commit**

```bash
git add src/components/workspace src/app/globals.css
git commit -m "feat: paper workspace chrome and Protect post-brief framing"
```

---

### Task 7: Landing film rewrite (night archive)

**Files:**
- Modify: `src/components/landing/LandingFilm.tsx` (primary)
- Modify: `src/lib/sfx.ts` (ambient start/stop from film mount)
- Modify: `src/app/globals.css` (landing-only film utility classes)

- [ ] **Step 1: Restructure first viewport (hero)**

Hero must contain only:

1. Brand: `BriefReady` in `font-display` (hero-level)  
2. One promise: `Vague → verified.`  
3. One support sentence  
4. One purple CTA group (scroll cue + optional jump to ceremony)  
5. Full-bleed dark grain / archival field (no cards, no badges, no stats)

```tsx
<section className="relative flex min-h-[100svh] flex-col justify-end px-6 pb-16 pt-24">
  <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
    Evidence-first scope clarification
  </p>
  <h1 className="font-display mt-4 max-w-3xl text-5xl leading-[0.95] text-ink md:text-7xl">
    BriefReady
  </h1>
  <p className="font-display mt-6 text-2xl text-ink md:text-3xl">
    Vague → verified.
  </p>
  <p className="mt-4 max-w-md text-sm text-muted">
    Paste a client request. Leave with confirmed expectations — and a signed scope.
  </p>
  <div className="mt-8 flex flex-wrap items-center gap-4">
    <a href="#ceremony" className="inline-flex min-h-11 items-center bg-brand px-5 text-sm text-paper">
      Enter the archive
    </a>
    <SfxMuteToggle className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted" />
  </div>
</section>
```

- [ ] **Step 2: Scroll chapters — four stages in new order**

Replace any Protect-before-Resolve chapter copy with:

1. Analyse — ledger / stamps  
2. Resolve — questions → confirmed  
3. Brief — plan artefacts  
4. Protect — purple seal / fingerprint  

Keep GSAP ScrollTrigger pattern already in file; update panel titles and scrub labels only where they name stages. Reduced-motion branch: static poster with same brand + CTA + ceremony form; **do not** start ambient.

- [ ] **Step 3: Ambient lifecycle**

```tsx
useEffect(() => {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }
  // Only start after user enables sound OR if already enabled
  if (!isSfxEnabled()) return;
  const stop = startLandingAmbient();
  return () => stop();
}, [/* re-run when mute toggled — lift enabled state or listen storage */]);
```

On ceremony commit → existing route to `/app?stage=analyse`; stop ambient in cleanup.

- [ ] **Step 4: Ceremony CTA**

Primary button classes: `bg-brand text-paper`. Label stays action-oriented (`Analyse request`). Sample links remain.

- [ ] **Step 5: Commit**

```bash
git add src/components/landing/LandingFilm.tsx src/app/globals.css src/lib/sfx.ts
git commit -m "feat: forensic night landing film with stage story and ambient"
```

---

### Task 8: Regression + verification gate

**Files:** none new — run suite; fix breakages only in presentation files

- [ ] **Step 1: Unit/integration**

```bash
npm test
npm run typecheck
```

Expected: all PASS. If StageRail/tests broke on ordering assumptions, fix tests to new order (do not revert product order).

- [ ] **Step 2: Lint + build**

```bash
npm run lint
npm run build
```

Expected: green.

- [ ] **Step 3: Manual DoD checklist (from spec §8)**

- [ ] `/` first viewport: brand-forward night archive, purple CTA, no cards/badges  
- [ ] Scroll film narrates Analyse → Resolve → Brief → Protect  
- [ ] Mute + reduced-motion: silent static poster  
- [ ] `/app` light paper even if OS dark  
- [ ] Rail order 01–04 matches catalog  
- [ ] Deep links all four stages; invalid → analyse  
- [ ] Analyse / Resolve / Brief / Protect still hit same APIs; drafts persist  
- [ ] Green confirmed / red conflict / purple protect + CTAs visible  
- [ ] Docs walkthrough matches new order  

- [ ] **Step 4: Final commit if fixes landed**

```bash
git add -A
git commit -m "fix: close forensic makeover verification gaps"
```

(Only include makeover-related files; do not sweep unrelated dirty worktree files.)

---

## Self-review (plan vs spec)

| Spec requirement | Task |
|---|---|
| Full rebrand / forensic mood | 3, 6, 7 |
| Dual theme dark landing / light workspace | 3 |
| High spectacle landing + calm workspace | 6, 7 |
| Mono + red/green/purple (purple = CTA + Protect) | 3, 4, 6 |
| Hybrid type (serif landing only) | 3, 7 (display on landing); 6 (no serif in chrome) |
| Full film bed sound + workspace cues + mute/RM | 5, 7 |
| Approach 2 ceremony + tool | all (engine out of scope) |
| Stage order Analyse → Resolve → Brief → Protect | 1, 2, 7, 8 |
| Evidence persistent | unchanged; chrome in 6 |
| Engine/APIs out of scope | explicit; no tasks touch `src/core` logic or route contracts |
| Docs/judge update | 2 |
| Verification DoD | 8 |

**Placeholders:** none intentional.  
**Type consistency:** `WorkspaceStage` remains `"analyse" \| "protect" \| "resolve" \| "brief"`; UI order from `WORKSPACE_STAGES` only.
