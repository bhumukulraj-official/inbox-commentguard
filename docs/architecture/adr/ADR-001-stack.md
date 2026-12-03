# ADR-001 — Next.js full-stack seeded moderation application

- **Status:** Accepted
- **Context:** The pilot demonstrates deterministic flagging and human moderation on a seeded comment list. Live Meta access would introduce app review and provider permissions that are not needed to validate the workflow.
- **Decision:** Use one maintained Next.js full-stack application with server-side domain modules and a client-approved seed fixture. Keep the moderation queue and preview in one deployment. Do not add a Meta connector or claim live publishing; live integration is a later ADR/scope decision.
- **Consequences:** The pilot is testable without provider access and ₹29,500 remains realistic. The client must approve the seed source and accept that hide/allow is preview-only. Live Meta work requires a new integration contract, app-review gate and price/date review.
