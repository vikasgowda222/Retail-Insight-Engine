---
name: Funnel pct_of_entry scale
description: The funnel API returns percentages as 0-100, not 0-1 fractions
---

`GET /api/stores/:storeId/funnel` returns `pct_of_entry` as a 0–100 value (e.g., 36.6 for 36.6%).

**Why:** The DB computation divides counts and multiplies by 100 before returning.

**How to apply:**
- CSS bar width: `style={{ width: \`${Math.min(100, stage.pct_of_entry)}%\` }}` — use directly, never `* 100`.
- `drop_off_pct` is also 0–100. Display as `${stage.drop_off_pct.toFixed(1)}%` not via `formatPercent()`.
- `conversion_rate` from this endpoint IS a 0–1 fraction → use `formatPercent(funnel.conversion_rate)`.
