# BriefReady Research Synthesis

Compiled from Round 1 plan (`BriefReady_aditjain2005.pdf`) and final product direction.

**Date:** 2026-12-05  
**Author context:** Adit Jain (`Adit-Jain-srm`) — CodeCrafters India 2026 Round 2  
**Critical deviation from Round 1 PDF:** MVP will use **Azure OpenAI** for candidate extraction/phrasing. Deterministic verification remains mandatory. This must be disclosed in the Round 2 PDF as a plan deviation.

---

## 1. Product lock (non-negotiable)

| Decision | Value |
|---|---|
| Positioning | Project Scope Clarification and Intelligence Platform |
| Tagline | From vague requests to verified expectations |
| Not | Generic AI content generator |
| Login | None in MVP |
| Integrations | None in MVP |
| Original wording | Preserved verbatim |
| Assumptions | Never presented as confirmed |
| Output | Editable + one-click copy |
| Persistence | Browser local storage |
| Design | Minimal · Professional · Monochrome (black / white / neutral grey) |

### Workflow judges must complete alone

1. **Capture** — paste request  
2. **Analyse** — requirements, source phrases, ambiguities  
3. **Resolve** — gaps + prioritised client questions  
4. **Generate** — editable brief + deliverables checklist  
5. **Protect** — compare revised request (basic Round 2)

### Requirement shape

```json
{
  "id": "req-001",
  "title": "Contact form",
  "category": "feature",
  "status": "confirmed",
  "source_quote": "with a contact form",
  "missing_details": ["Required fields", "Submission destination"]
}
```

**Invariant:** `source_quote` for Confirmed/Unclear must be an exact substring of the original request. Missing items never invent quotes.

### Clause split rule (adopt)

For `"Build a simple contact form"`:

- Contact form → **Confirmed**
- Simple → **Unclear** (with explanation)
- Form fields / destination → **Missing**

Do not mark the whole requirement Unclear.

---

## 2. Round 2 priorities (72h)

| Pri | Task |
|---|---|
| P0 | Next.js + monochrome UI + input |
| P0 | Extraction + classification |
| P0 | Exact source evidence + ambiguity |
| P0 | Editable brief + checklist |
| P0 | Client questions + copy |
| P1 | Scope Gap Radar |
| P1 | Basic Scope Drift Detector |
| P0 | Tests, deploy, submission |

**Do not build:** auth, profiles, settings, elaborate dashboards.

### Round 3 promises

1. Advanced Scope Change Impact Analyzer  
2. Decision Dependency Graph  
3. Acceptance Criteria / Definition-of-Done Builder  

### Judging weights

Core workflow 30 · Technical depth 25 · Plan progress 20 · R3 improvements 15 · Usability 10

---

## 3. Patterns to adopt (ranked)

### P0 — ship in Round 2

1. **Quote-or-drop firewall** (Pintu / Chxhat / Nirmal) — every Confirmed/Unclear passes exact substring (+ prefer offsets). Unverifiable AI claims never become Confirmed.
2. **Hybrid pipeline** (Nirmal / Himavanth / Chxhat) — Azure proposes candidates; deterministic code verifies, classifies, fills Missing, builds brief.
3. **Rules override optimistic AI** (Nirmal) — if rules say Unclear/Missing and AI says Confirmed, rules win.
4. **Modifier vs meaning-dependent vague split** (Chxhat / product direction) — keep concrete noun Confirmed; isolate vague adjective as Unclear.
5. **Fixed completeness categories** (Chxhat 11 / product Scope Gap Radar 7+) — Missing = category never mentioned.
6. **Confirmed-only brief fields** — unresolved → `"To be confirmed"`.
7. **Local negation + conflict pass** (Pintu / Thanmay / Dark) — `No payment but include login` must not exclude login.
8. **Rule-based fallback when Azure fails** (Nirmal) — judge demo never hard-fails.
9. **PII redaction before Azure call** (Himavanth) — restore after analysis for display.
10. **Labelled regression cases** (Nirmal / Pintu / J-J22) — invariant: every quote ⊆ source.

### P1 — if P0 solid

- Client reply re-audit (Dark / Rudra / Akhil)  
- Readiness score on fixed taxonomy (Nirmal / Akhil)  
- Question phase: before quote vs before kickoff (Adi)  
- Scope drift baseline diff (product Protect step)  
- Playwright happy-path (Chxhat)

### Avoid copying

- Shipping AI Confirmed without verification (common failure)  
- Clause-global negation/hedge (Pintu/Rudra weakness)  
- Flattening nested form fields into top-level features (Rudra)  
- Manual promote-to-Confirmed without provenance (Rudra)  
- Claiming scope drift when only concatenating replies  
- Incomplete UI with polished README (J-J22 mismatch)  
- Heavy Gemini/Anthropic-specific SDKs — use Azure OpenAI chat completions + Zod schema

---

## 5. Design read (from design-taste + award-page-motion)

> Reading this as: freelancers/small-agency **product tool** landing + workspace, with **Minimal · Professional · Monochrome** language, leaning toward **Next.js + Tailwind + shadcn**, restrained motion on marketing only, workspace motion = feedback not cinema.

| Dial | Value | Reason |
|---|---|---|
| DESIGN_VARIANCE | 5 | Monochrome professional; slight asymmetry OK, no chaos |
| MOTION_INTENSITY | 5 | Landing: short authored beats; analyzer: opacity/transform feedback only |
| VISUAL_DENSITY | 4 | Airy sections, dense evidence ledger where needed |

**Tokens:** paper off-white, ink near-black (not `#000`), one grey scale, **no blue accent**, no purple. Sharp or soft radius — pick one and lock.

**Award-page-motion thesis (landing only):**

1. Metaphor — clarity from fog: vague client text resolves into verified ledger cells  
2. Hero material — monochrome type + single request surface  
3. Playhead — scroll reveals Confirmed / Unclear / Missing as distinct states  
4. Ceremony — Analyse click: control commits → brief wave → results  
5. Still — reduced motion shows resolved ledger poster, film paused  

Workspace UI is **not** a scroll film. Use design-taste rules for product chrome; award motion only for marketing/landing.

---

## 6. Submission checklist (track)

- [ ] Public deployed URL (no sign-in)  
- [ ] Public GitHub repo with commit history in build window  
- [ ] Updated Round 2 PDF (actual build + AI disclosure)  
- [ ] Completed features list  
- [ ] Tech + implementation details  
- [ ] Deviations from Round 1 (esp. Azure OpenAI)  
- [ ] Three Round 3 improvements  
- [ ] Incognito link test  
- [ ] Deployed app works without auth  

Disclose AI coding assistance per event rules.
