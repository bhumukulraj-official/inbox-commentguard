# ADR-004 — Deterministic literal matching with human-only action

- **Status:** Accepted
- **Context:** The value is a predictable first pass, not guaranteed abuse detection. Automated hiding would create unreviewed false positives and imply a live integration that is not in scope.
- **Decision:** Trim entries and perform case-insensitive literal substring matching over stored comment text. Do not use stemming, synonyms, translation, language detection, regex or a model. Classification records matched entries and positions. A moderator must explicitly hide/allow/unhide in the preview; no external social action occurs.
- **Consequences:** Results are testable and explainable, but false positives/negatives remain possible and are disclosed. The client must approve matching and seed expectations. Semantic/model moderation or live platform actions require new scope, privacy review and an integration ADR.
