# Pilot specification — CommentGuard

Status: **Proposed for client confirmation**. Price: **₹29,500**. Buyer: D2C Brand / Influencer. This file supplies the BRD, FRD-level behavior and open-decision register. `PRD.md` remains the feature source; `SCOPE.md` remains the commercial boundary.

## 1. Business requirements (BRD)

### Business need, payer and current workflow

D2C brands and creators receive spam or abusive comments and manually scan each post. The buyer is one brand/creator operator; the buyer pays the studio **₹29,500** and pays hosting directly. Today the operator reads comments in the social inbox and hides items manually. The job is to open a seeded comment list, maintain an editable word list, flag literal matches and let a person hide or allow in the preview with reversible audit. The buyer can show a repeatable first-pass moderation queue and the reason for each flag. Success means F1–F4 pass, matching is deterministic, false positives can be reversed and no claim of complete abuse detection or live Meta publishing is made.

Current cost baseline to confirm before M1: comments per post/week, moderator minutes, current moderation/tool spend and any later Meta app-review effort. No numeric moderation-time saving or detection-rate claim is made.

### Constraints and assumptions

One brand page, one moderator, one seeded comment set and one production environment. No all-platform moderation, guaranteed abuse detection, autonomous FAQ replies or live Meta action. The client supplies the seed source, word list, matching/locale expectations, unhide/appeal/audit behavior and retention. Meta permission/app review is a later integration gate, not a launch dependency for this seeded pilot.

## 2. FRD-level behavior

### Roles and permissions

- **Moderator/operator:** the only human role. Opens seeded comments, edits the word list, reviews flags and hides/allows/unhides in the preview.
- **Worker/service:** evaluates literal matches and records flag reasons; cannot hide/allow or change the word list.
- **Anonymous/public:** no access to comments, word lists, moderation actions or audit.

### F1 — Open seeded comments for one brand page

- **Actor:** Moderator.
- **Input:** approved seed fixture with comment ID, author display label, text, timestamp and optional post reference.
- **Output:** `Comment` list for the single brand page in `received` state.
- **Validation:** fixture schema, bounded text/IDs and unique seed comment IDs; source is labelled synthetic/client-approved, not live Meta.
- **Empty state:** no seeded comments shows a true empty list and fixture instructions.
- **Error state:** invalid fixture leaves the prior list unchanged and shows a validation error.
- **Permission failure:** anonymous/cross-business seed or comment access is denied; worker cannot replace the seed.

### F2 — Maintain editable word list

- **Actor:** Moderator.
- **Input:** word/phrase, optional active flag and list version.
- **Output:** saved `WordList` used by subsequent classification.
- **Validation:** non-empty trimmed entries, length/count limits and duplicate handling; matching semantics are fixed by CG-02.
- **Empty state:** no words shows an empty list and an add action; classification produces no flags until words exist.
- **Error state:** invalid/duplicate entry leaves the prior list unchanged and shows field errors.
- **Permission failure:** worker/anonymous cannot edit the list or read another brand's list.

### F3 — Flag literal matches

- **Actor:** Worker/service.
- **Input:** comment text and active word-list version.
- **Output:** `Classification` with flagged/unflagged state, matched word(s), positions/reason and list version.
- **Validation:** trimmed case-insensitive literal substring matching; no stemming, synonyms, translation, language detection or regex. Re-run is idempotent per comment + list version.
- **Empty state:** no comments/words produces a true empty classification result.
- **Error state:** invalid text/list leaves the comment unclassified and retryable; no hidden action occurs.
- **Permission failure:** worker cannot hide/allow; anonymous/cross-business classification is denied.

### F4 — Human hide/allow in preview

- **Actor:** Moderator.
- **Input:** flagged comment, decision `hide`, `allow` or `unhide`, optional reason and classification version.
- **Output:** comment in `hidden_or_allowed` with decision, actor, timestamp and audit; optional `appealed` marker.
- **Validation:** only flagged comments can be hidden; allow/unhide reverses a prior decision under the same preview; no external Meta call occurs.
- **Empty state:** no flagged comments shows an empty moderation queue.
- **Error state:** stale classification/decision leaves the prior state unchanged and asks the moderator to refresh; the action is not falsely reported as published.
- **Permission failure:** worker/anonymous cannot decide; cross-business moderation is denied.

### State and action rules

`received → classified → queued → hidden_or_allowed → appealed`

- Seed import: creates `received`; duplicate seed IDs return the existing comment.
- Classification: `received → classified`; flagged items enter `queued` for human review, while unflagged items remain classified with no queue action.
- Moderator hide/allow: `queued → hidden_or_allowed` with actor/reason; unhide reverses to the allowed preview state with audit.
- Appeal marker: `hidden_or_allowed → appealed` records the request; a moderator decision returns it to `hidden_or_allowed` with a new audit entry.
- Word-list edits create a new version; existing classifications retain their version and may be re-run explicitly. No action calls Meta or changes a live social comment.

## 3. Open decisions

| ID | Decision | Owner | Status | Due gate / build impact |
|---|---|---|---|---|
| CG-01 | Seeded pilot has no live Meta launch gate; Meta integration is later | Studio lead + Client owner | **Resolved for this pilot, client sign-off required** | Written in PRD/SCOPE; live Meta needs new contract/scope |
| CG-02 | Trimmed case-insensitive literal substring matching; no stemming/synonyms/translation/language detection | Studio lead + Client moderator | **Resolved for this pilot** | Blocks F2/F3 acceptance |
| CG-03 | Seed source, fixture ownership and synthetic/client-approved labelling | Client moderator | **Open — blocker** | M1; blocks F1 |
| CG-04 | Word-list limits, duplicate handling and re-classification after edits | Client moderator | **Open — blocker** | M1; blocks F2/F3 |
| CG-05 | Unhide/appeal states, reason requirements and audit visibility | Client moderator | **Open — blocker** | M2; blocks F4 |
| CG-06 | Representative comments/word list, acceptance signatory and retention | Client owner | **Open — blocker** | M2/M3; blocks acceptance |
| CG-07 | Tax treatment, revisions, warranty/support/cancellation/IP | Studio lead + Client owner | **Open — commercial gate** | Blocks quote/contract |

Unresolved seed, list, moderation and acceptance-owner items must be closed before a development prompt is treated as build-ready. Live Meta access requires a separate integration contract and scope decision.
