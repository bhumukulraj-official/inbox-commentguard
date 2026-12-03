# Testing and acceptance — CommentGuard

Status: **cases defined; execution not yet recorded**. Use the approved synthetic comment/word-list fixtures. Every case needs fixture, environment, result, timestamp, reviewer and sanitized evidence.

## Feature acceptance cases

| ID | Feature | Pass case | Fail case |
|---|---|---|---|
| CG-F1-P / CG-F1-F | Seeded comments | **Pass:** the approved fixture loads one brand page's comments once with source label and stable IDs. | **Fail:** invalid fixture leaves the prior list unchanged; anonymous/cross-business access is denied; worker cannot replace the seed; no live Meta claim appears. |
| CG-F2-P / CG-F2-F | Word list | **Pass:** the moderator adds/edits/deactivates valid entries and saves a versioned list. | **Fail:** empty/overlong/duplicate entries leave the prior list unchanged; worker/anonymous cannot edit; cross-business list access is denied. |
| CG-F3-P / CG-F3-F | Literal flagging | **Pass:** comments with listed substrings are flagged with matched entries/positions and list version under case-insensitive literal rules. | **Fail:** no stemming/synonym/translation/regex/model match occurs; invalid input is retryable; re-running the same comment/list version creates no duplicate classification; worker cannot hide. |
| CG-F4-P / CG-F4-F | Human moderation | **Pass:** the moderator hides, allows, unhides or records an appeal with actor/reason/timestamp and reversible preview state. | **Fail:** stale classification leaves the prior state unchanged; worker/anonymous cannot decide; no Meta/live-publish request occurs; cross-business moderation is denied. |

## State, matching and audit checks

- Verify every transition in `PILOT_SPEC.md` §"State and action rules", including unflagged comments, unhide and appeal.
- Test case changes, substring matches inside larger words, punctuation, whitespace, duplicate entries, empty list and non-English text under the literal rule.
- Edit the word list and confirm old classifications retain their version; explicit re-run uses the new version without duplicate results.
- Confirm every hide/allow/unhide/appeal is append-only and attributable.

## Security and operational checks

- Anonymous/cross-business users cannot read comments, word lists, classifications or decisions; worker cannot moderate.
- Seed data is labelled synthetic/client-approved; no Meta token, live comment action or unapproved personal data appears.
- Staging smoke, backup restore and one representative seed/list/classification/moderation verification are recorded before M3.

## Release gate / evidence register

No unresolved critical/high security, cross-business access, misleading-detection or audit-loss defect is accepted. The client approves F1–F4, seed/matching/moderation rules and the preview-only boundary. All current results are **NOT RUN**.

| Evidence item | Required record |
|---|---|
| Test execution | Test ID, fixture ID, environment, result, timestamp and reviewer |
| Classification evidence | Comment/list version, matched entries/positions and expected vs actual flag |
| Moderation evidence | Decision, actor/reason/timestamp and reversal/appeal result |
| Handover | Accepted limitations, retention owner and client signatory |
