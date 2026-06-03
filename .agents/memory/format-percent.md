---
name: formatPercent vs raw percentage display
description: formatPercent() multiplies by 100; some API fields are already 0-100
---

`formatPercent(val)` in `artifacts/dashboard/src/lib/formatters.ts` multiplies by 100 and appends `%`.
It expects a 0–1 fraction (e.g., `0.187` → `"18.7%"`).

**Fields that ARE 0–1 fractions → use formatPercent():**
- `metrics.conversion_rate`
- `metrics.avg_dwell_ms` (not a percent)
- `funnel.conversion_rate`
- `visitors.abandonment_rate`
- `queue.abandonment_rate`

**Fields that are already 0–100 → display directly:**
- `funnel.stages[].pct_of_entry` → `${Math.min(100, val)}%` for CSS
- `funnel.stages[].drop_off_pct` → `${val.toFixed(1)}%`
- `queue.queue_health_score` → `Math.round(val)` (integer 0-100)
- `metrics.health_score` → integer, display directly
