# Archived Reference Analysis — Not Implementation Requirements

The four files in this folder are **historical analysis drafts**, originally prepared from the Koda storefront and dashboard. They may help explain screens, data fields or possible endpoints, but they **do not define mandatory features, models, architecture or approval gates**.

- [KODA_API_REQUIREMENTS.md](KODA_API_REQUIREMENTS.md) — preliminary route inventory, not the current API contract.
- [KODA_BACKEND_ANALYSIS.md](KODA_BACKEND_ANALYSIS.md) — screen and functional observations.
- [KODA_DATABASE_DESIGN.md](KODA_DATABASE_DESIGN.md) — an older proposed schema; some collections conflict with the simpler agreed models.
- [KODA_FEATURE_CHECKLIST.md](KODA_FEATURE_CHECKLIST.md) — historical checklist; current Issues define tasks.

**Authoritative order:** official training requirements → [agreed decisions](../DECISIONS.md) → [shared API contract](../API_CONTRACT_DRAFT.md) → assigned GitHub Issues → implementation. In particular, avoid implementing a separate Review collection, duplicated Wishlist, complicated reservation-expiry system or extra service merely because it appears in these older drafts.

The files are preserved for traceability rather than deleted. If a useful UI requirement is missing from the current Issues, discuss that specific behavior with the relevant WP owner.
