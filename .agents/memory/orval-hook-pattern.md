---
name: Orval hook calling pattern
description: How to call generated React Query hooks when there is no request body
---

Generated hooks have signature: `useGetX(pathParam, body, options)`.

**Rule:** When there is no request body (GET requests), always pass `undefined` as the second argument. Options go third.

**Why:** Orval generates hooks with positional args. Passing options as second arg silently breaks the query.

**How to apply:**
```tsx
// Correct
useGetStoreMetrics(storeId, undefined, { query: { enabled: !!storeId } })
useGetOverview(undefined, { query: { queryKey: getGetOverviewQueryKey() } })

// Wrong — options end up as body
useGetStoreMetrics(storeId, { query: { enabled: !!storeId } })
```
