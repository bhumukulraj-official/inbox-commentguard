# ADR-002 — PostgreSQL with versioned word lists and decisions

- **Status:** Accepted
- **Context:** Flags must be explainable and reversible, and word-list edits must not silently rewrite prior classification evidence.
- **Decision:** Use PostgreSQL for `Comment`, `WordList`, `WordEntry`, `Classification`, `ModerationDecision`, `Appeal` and `AuditEntry`. Store the word-list version and matched entries with each classification. Enforce unique business + seed comment ID and unique comment + word-list version classification. Record hide/allow/unhide/appeal as append-only decisions with actor/reason/timestamp.
- **Consequences:** Every flag and moderation action is reproducible and reversible. The client must approve retention and seed ownership. Exact constraints/indexes are set after CG-03 to CG-05 close.
