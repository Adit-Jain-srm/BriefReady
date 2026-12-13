# Product decisions and trade-offs

The [Round 1 plan](BriefReady_aditjain2005_round1.pdf) described a rules-based review of one pasted request. The current build addresses a harder case. A freelancer receives several messages and documents, and only some of them replace earlier decisions.

These are design decisions supported by worked examples and software checks. No user-study results or accuracy estimates are claimed.

## Why preserve each source?

A phrase like “admin dashboard” can appear inside both an instruction and an exclusion. Flattening the documents into one summary loses that distinction. BriefReady checks each clause in context and retains the source, page and excerpt. Repeated support is grouped. A later mention alone cannot overrule the earlier wording.

**Trade-off.** Document readers recover text, not the intent behind an image. Weak OCR and uncertain changes require human review. The [mixed-page tests](../tests/intake/integrated.test.ts) cover a scan beside selectable text, including a negation at the boundary.

## Why combine a model with rules?

A model can suggest interpretations outside a fixed vocabulary. It can also cite real words while attaching the wrong title. The engine checks both the source span and the meaning of the claim. Rules run first, so a failed provider does not prevent review.

**Trade-off.** Conservative checks can miss a valid paraphrase. The coverage view lets a reviewer inspect unused wording. The [labelled examples](../src/evals/cases/index.ts) include stolen quotes, invented text and a description of an existing system mistaken for new work.

## Why keep two reviews?

A clear website specification can still leave payment and cancellation unsettled. Folding both into one score would hide what the freelancer needs to ask. The scope score measures project coverage. The separate commercial review lists each decision, its impact and a question.

**Trade-off.** English rules can miss nuanced exceptions. A term marked **Stated** still needs review. The [commercial workflow tests](../tests/commercial/workflow.test.ts) check that answering a business question does not change delivery scope.

## Why keep a guest draft alongside private projects?

A reviewer can try the full workflow without registering. The guest draft saves automatically. A separate browser library lets a reviewer name, reopen and edit several briefs without changing that draft.

**Trade-off.** Clearing site data removes the guest draft and named browser projects. The configured local server also allows a reviewer to sign in with Clerk and save a private copy in SQLite. Manual saves keep the owner in control of scope changes. Optimistic revision checks protect against overwriting a newer save from another tab.

## Why limit assistant access?

The five [MCP tools](../developer/tools.mdx) run locally for text. A saved project contains evidence that can identify clients, so the owner must grant access to one saved version. A token expires after one hour and saving invalidates it. Comparison stays read-only. This limits unattended access while leaving the decision to accept a change with the reviewer.
