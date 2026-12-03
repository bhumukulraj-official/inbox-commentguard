# ADR-003 — Single-moderator authorization

- **Status:** Accepted
- **Context:** The seeded pilot has one moderator and no public comment submission or brand-client portal. Comments and moderation decisions are still business data.
- **Decision:** Use one maintained operator authentication mechanism with secure sessions and business-scoped authorization. Worker may classify but cannot decide or edit the word list. Every comment, list, classification, decision and audit query checks business ownership; anonymous access is denied.
- **Consequences:** No public moderation or multi-brand access is built. The client must own operator offboarding. Multi-moderator or client-facing access needs a new ADR and price.
