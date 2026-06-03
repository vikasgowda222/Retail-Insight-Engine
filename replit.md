# Purplle Store Intelligence Platform

A full-stack retail analytics platform built for the Purplle Tech Challenge 2026. Processes CCTV video → YOLOv8 detection → structured events → Express analytics API → Neo-Brutalist React dashboard.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000 / workflow port 8080)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/scripts run seed-rich` — seed 120 synthetic visitors + anomalies
- `python3 pipeline/detect.py --job-id <uuid>` — run CCTV detection pipeline (falls back to simulation)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5 + Zod validation
- DB: PostgreSQL + Drizzle ORM (8 tables)
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec → React Query hooks)
- Build: esbuild (CJS bundle)
- Frontend: React + Vite + Tailwind + Recharts, Neo-Brutalist design
- Detection pipeline: Python 3, YOLOv8 (ultralytics), OpenCV fallback to simulation

## Where things live

- `lib/db/src/schema/` — all 8 DB tables (stores, cameras, zones, events, sessions, anomalies, transactions, pipeline_runs)
- `lib/api-spec/openapi.yaml` — OpenAPI contract (source of truth for all routes)
- `artifacts/api-server/src/routes/` — 15 route files (events, stores, metrics, funnel, zones, visitors, queue, anomalies, insights, heatmap, cameras, timeline, overview, pipeline, health)
- `artifacts/dashboard/src/pages/` — 10 React pages (Overview, StoreDashboard, ZoneAnalytics, QueueAnalytics, VisitorAnalytics, AnomalyCenter, Insights, Cameras, PipelineStatus, ReviewerCenter)
- `artifacts/dashboard/src/lib/formatters.ts` — shared formatters (formatMs, formatPercent, formatNumber, formatCurrency)
- `pipeline/detect.py` — Python YOLOv8 detection pipeline with centroid tracker + simulation fallback
- `scripts/src/seed-rich.ts` — rich 120-visitor synthetic data seeder
- `attached_assets/` — sample CCTV videos (.mp4) and event data (.jsonl, .csv)

## Architecture decisions

- **OpenAPI-first**: All 15 routes defined in `lib/api-spec/openapi.yaml` before implementation. Orval generates React Query hooks and Zod schemas automatically.
- **Dual store_id convention**: Sample data uses `ST1076` but normalized to `store_1076` throughout. All unification done at ingest via `normalizeStoreId()` in seeder.
- **Anomaly auto-detection**: `GET /api/stores/:storeId/anomalies` computes and upserts anomalies on every call with 2-hour deduplication by type. No separate job needed.
- **YOLOv8 with graceful fallback**: `pipeline/detect.py` detects person class (0) and emits structured events; when ultralytics/cv2 unavailable, generates synthetic events from video file-size heuristics.
- **Hook pattern for API client**: `useGetStoreMetrics(storeId, undefined, { query: { enabled: !!storeId } })` — second arg is always `undefined` (no body), options go third.

## Product

- **Executive Overview**: Multi-store health grid, aggregate KPIs (visitors, conversion, revenue, anomalies)
- **Store Dashboard**: Per-store real-time metrics, hourly traffic/conversion chart, conversion funnel with drop-off analysis
- **Zone Analytics**: Spatial heatmap overlay + zone performance table (dwell, conversion, productivity score)
- **Queue Analytics**: Avg depth, wait time, abandonment rate, queue health score, timeline chart
- **Visitor Analytics**: Demographics (gender/age distribution), returning visitors, recent sessions table
- **Anomaly Center**: Auto-detected alerts with severity, root cause, impact, recommended action, acknowledge/resolve workflow
- **AI Insights**: Rule-based health score + key findings + recommended actions with impact/effort matrix
- **Camera Monitor**: Per-camera status (ONLINE/OFFLINE/DEGRADED), event counts, uptime metrics
- **Pipeline Status**: Trigger detection pipeline, show last run status, files processed, events ingested
- **Reviewer Center**: Architecture diagram, DB schema summary, full API endpoint list with live status

## User preferences

_No explicit preferences recorded yet._

## Gotchas

- **Never run `pnpm dev` at root** — use workflow restart or `pnpm --filter` instead.
- **DB push vs migrate**: Use `pnpm --filter @workspace/db run push` for dev schema changes only. Generate proper migrations for production.
- **Funnel `pct_of_entry`**: API returns 0–100 (percentage, not fraction). Frontend uses `Math.min(100, stage.pct_of_entry)` directly — do NOT multiply by 100.
- **Heatmap cell coordinates**: API returns `x`, `y`, `width`, `height` as 0–1 fractions. Frontend multiplies by 100 for CSS `%` positioning.
- **formatPercent expects 0–1 fractions**: multiplies by 100. `drop_off_pct` from funnel API is already 0–100, so display directly as `${val.toFixed(1)}%`.
- **Store ID normalization**: Sample data mixes `ST1076` and `store_1076`. Events table should always use `store_1076`. Run `UPDATE events SET store_id = 'store_1076' WHERE store_id = 'ST1076'` if needed.
- **Session correlation**: Sessions are linked to billing events via `visitor_id`. Entry events use `id_token` format (ID_60001), zone events use `track_id` integer strings (101). Seeder uses consistent `SIM_RICH_XXXX` IDs.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
- API server proxy path: `/api` → `localhost:8080` (configured in artifact.toml)
- Dashboard proxy path: `/` → `localhost:23183` (Vite dev server)
