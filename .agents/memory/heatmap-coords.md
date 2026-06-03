---
name: Heatmap coordinate scale
description: Heatmap API returns zone positions as 0-1 fractions, must multiply by 100 for CSS %
---

`GET /api/stores/:storeId/heatmap` returns cells with `x`, `y`, `width`, `height` as 0–1 fractions.

**Why:** Backend stores coordinates in normalized space (0–1) for resolution-independence.

**How to apply:**
```tsx
style={{
  left: `${(cell.x * 100).toFixed(1)}%`,
  top: `${(cell.y * 100).toFixed(1)}%`,
  width: `${((cell.width || 0.1) * 100).toFixed(1)}%`,
  height: `${((cell.height || 0.1) * 100).toFixed(1)}%`,
}}
```
Using `cell.x` directly as `%` results in values like `0.05%` which is visually invisible.
