# Cost — CommentGuard

Provisional budget for build. No quote has been issued to a client, and no payment has been recorded.

- Pilot label: bounded pilot MVP
- Total: ₹29,500
- Total in paise for payment APIs: 2950000
- Tax: unconfirmed. Treat the figure as the development amount only.
- Client pays hosting, domains, AI usage, storage, SMS/WhatsApp, telephony, API subscriptions and payment transaction fees directly.

## Line items
Quote line items on the studio API use rupees.

| Work package | Rupees | Paise |
|---|---:|---:|
| Brief, prototype and provider feasibility | ₹5,900 | 590000 |
| Implement the approved pilot workflow | ₹16,225 | 1622500 |
| Acceptance tests and defect corrections | ₹4,425 | 442500 |
| Deployment instructions and handover | ₹2,950 | 295000 |
| **Total** | **₹29,500** | **2950000** |

## Payment schedule
- Advance, on accepted quote: ₹14,750 (1475000 paise)
- Final, on the agreed review gate: ₹14,750 (1475000 paise)
- Payments are separate from the M1–M3 delivery gates.

## Left out of this price
All-platform moderation, guaranteed abuse detection, autonomous FAQ replies. Also excluded: native mobile apps, enterprise multi-tenancy unless explicitly scoped, data migration, 24/7 support, custom hardware, penetration-test certification and full legal/tax compliance certification.

## Still open before a quote is sent

| Item | Owner | Status | Due gate / build impact |
|---|---|---|---|
| CG-03 seed source/fixture ownership/labelling | Client moderator | Open — blocker | M1; blocks seed |
| CG-04 word-list limits/duplicates/re-classification | Client moderator | Open — blocker | M1; blocks matching |
| CG-05 unhide/appeal/reason/audit visibility | Client moderator | Open — blocker | M2; blocks moderation |
| CG-06 comments/word-list fixtures, acceptance signatory and retention | Client owner | Open — blocker | M2/M3; blocks acceptance |
| CG-01 seeded pilot has no live Meta launch gate; Meta integration is later | Studio lead + Client owner | Resolved for this pilot, client sign-off required | Written in PRD/SCOPE; live Meta needs new contract/scope |
| CG-02 trimmed case-insensitive literal substring matching; no stemming/synonyms/translation/language detection | Studio lead + Client moderator | Resolved for this pilot | Blocks F2/F3 acceptance |
| CG-07 tax inclusive/exclusive, revisions, contract signature, quote validity, warranty, support, cancellation and IP | Studio lead + Client owner | Open — commercial gate | Blocks quote/contract |
