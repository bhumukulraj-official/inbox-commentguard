# Product requirements — CommentGuard

Status: proposed for client confirmation. Budget envelope: ₹29,500. BRD, per-feature behavior and open decisions: `PILOT_SPEC.md`.

## Business need and payer

D2C brands and creators receive spam or abusive comments and manually scan each post. The buyer is one brand/creator operator; the buyer pays the studio **₹29,500** and pays hosting directly. Today the operator reads comments in the social inbox and hides items manually. The job is to open a seeded comment list, maintain an editable word list, flag literal matches and let a person hide or allow in the preview with reversible audit. The buyer can show a repeatable first-pass moderation queue and the reason for each flag.

## Users and intended result

- **Moderator/operator:** the only human role. Opens seeded comments, edits the word list, reviews flags and hides/allows/unhides in the preview.
- **Worker/service:** evaluates literal matches and records reasons; cannot hide/allow or change the word list.
- **Anonymous/public:** no access. See `PILOT_SPEC.md` for the permission matrix and the resolved seeded-pilot boundary.

## Pilot functional requirements

1. **F1:** Open a seeded, client-approved list of comments for one brand page.
2. **F2:** Keep a versioned word list the operator can edit.
3. **F3:** Flag comments containing a listed word using trimmed case-insensitive literal substring matching; no stemming, synonyms, translation or language detection.
4. **F4:** Let the operator mark a flagged comment hidden in the preview, allow/unhide it and record appeal/audit. No live Meta action.

## Main user journey

The moderator loads the approved seed, edits the word list and runs classification. Flagged comments enter a human queue with matched entries and positions. The moderator hides or allows in the preview and can reverse the decision. Word-list edits create a new version; old classification evidence is preserved. Hide/allow is never represented as a live social-platform action.

Domain lifecycle proposal: `received → classified → queued → hidden_or_allowed → appealed`.

## Acceptance and success evidence

- Demonstrate F1–F4 using the pass/fail cases in `../engineering/TESTING_STRATEGY.md`; retain sanitized evidence in the handover checklist.
- Prove case/substring behavior, empty/duplicate word entries, idempotent re-classification, unhide/appeal audit and permission failures.
- Prove no live Meta request occurs and no result claims complete abuse detection.
- Agree numeric targets using the approved representative seed before acceptance; false positives and false negatives remain possible.

## Dependencies and launch constraints

- The client supplies seed source, word list, matching/locale expectations, unhide/appeal/audit behavior and retention (`PILOT_SPEC.md` §3).
- One brand page, one moderator, one seeded comment set and one production environment.
- Meta permission/app review is a later integration gate, not a launch dependency for this seeded pilot.
- No all-platform moderation, guaranteed abuse detection, autonomous FAQ replies or live Meta action.

## Non-functional baseline

Use HTTPS, server-side secrets, least-privileged moderator access, input limits and audit trails for important writes. UI must expose empty/loading/error states, keyboard-accessible controls and mobile-readable moderation screens. Baseline workload is one seeded brand page, not a social-platform moderation service. Availability, response-time and recovery SLAs are not sold at this price.

## Decisions required before build

See `PILOT_SPEC.md` §3. CG-01 and CG-02 are resolved for this pilot, subject to client sign-off on the seeded/preview boundary. CG-03 through CG-06 are unresolved build/acceptance blockers; CG-07 is a commercial gate.
