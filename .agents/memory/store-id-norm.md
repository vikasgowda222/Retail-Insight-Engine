---
name: Store ID normalization
description: Sample data mixes ST1076 and store_1076; canonical form is store_1076
---

The Purplle sample data uses `ST1076` in zone/queue/billing events but `store_1076` in entry events.

**Why:** Different upstream systems emit different ID formats.

**Rule:** Canonical store ID is always `store_1076`. Normalize at ingest.

**How to apply:**
- At ingest: call `normalizeStoreId(id)` which maps `ST1076` → `store_1076`.
- If legacy rows exist: `UPDATE events SET store_id = 'store_1076' WHERE store_id = 'ST1076'`
- Sessions and transactions should always use `store_1076`.
- All API queries filter by `store_1076`.
