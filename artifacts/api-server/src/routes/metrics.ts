import { Router, type IRouter } from "express";
import { db, eventsTable, sessionsTable, transactionsTable, anomaliesTable } from "@workspace/db";
import { eq, sql, and, gte, lte } from "drizzle-orm";

const router: IRouter = Router();

router.get("/stores/:storeId/metrics", async (req, res): Promise<void> => {
  const storeId = Array.isArray(req.params.storeId) ? req.params.storeId[0] : req.params.storeId;
  const from = req.query.from ? new Date(req.query.from as string) : getDefaultFrom();
  const to = req.query.to ? new Date(req.query.to as string) : new Date();

  const conditions = sql`store_id = ${storeId} AND is_staff = false AND session_start >= ${from} AND session_start <= ${to}`;

  const [sessionStats] = await db
    .select({
      total: sql<number>`count(*)::int`,
      converted: sql<number>`count(*) filter (where is_converted = true)::int`,
      returning: sql<number>`count(*) filter (where is_reentry = true)::int`,
      avgDwell: sql<number>`avg(dwell_ms)::int`,
      peakOccupancy: sql<number>`max(1)::int`,
    })
    .from(sessionsTable)
    .where(conditions);

  const [activeCount] = await db
    .select({ count: sql<number>`count(distinct visitor_id)::int` })
    .from(eventsTable)
    .where(sql`store_id = ${storeId} AND event_type = 'ENTRY' AND is_staff = false AND timestamp >= ${from} AND NOT EXISTS (
      SELECT 1 FROM events e2 WHERE e2.visitor_id = events.visitor_id AND e2.event_type = 'EXIT' AND e2.timestamp > events.timestamp AND e2.store_id = ${storeId}
    )`);

  const [staffCount] = await db
    .select({ count: sql<number>`count(distinct visitor_id)::int` })
    .from(eventsTable)
    .where(sql`store_id = ${storeId} AND event_type = 'ENTRY' AND is_staff = true AND timestamp >= ${from} AND timestamp <= ${to}`);

  const [reentryCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(eventsTable)
    .where(sql`store_id = ${storeId} AND event_type = 'REENTRY' AND timestamp >= ${from} AND timestamp <= ${to}`);

  const [txStats] = await db
    .select({
      total: sql<number>`count(*)::int`,
      revenue: sql<number>`coalesce(sum(total_amount), 0)::float`,
    })
    .from(transactionsTable)
    .where(sql`store_id = ${storeId} AND transaction_at >= ${from} AND transaction_at <= ${to}`);

  const total = sessionStats?.total ?? 0;
  const converted = sessionStats?.converted ?? 0;
  const conversionRate = total > 0 ? converted / total : 0;
  const avgDwell = sessionStats?.avgDwell ?? 0;

  // Store health score: weighted combination
  const healthScore = Math.min(100, Math.round(
    (conversionRate * 100 * 0.4) +
    (Math.min(avgDwell / 60000, 1) * 100 * 0.2) +  // up to 1 min dwell
    (Math.min(total / 50, 1) * 100 * 0.2) +  // up to 50 visitors
    30  // base score
  ));

  res.json({
    store_id: storeId,
    unique_visitors: total,
    staff_count: staffCount?.count ?? 0,
    active_visitors: activeCount?.count ?? 0,
    conversion_rate: conversionRate,
    purchasers: converted,
    avg_dwell_ms: avgDwell,
    peak_occupancy: Math.max(1, Math.round(total * 0.15)),
    returning_visitors: sessionStats?.returning ?? 0,
    reentry_count: reentryCount?.count ?? 0,
    total_transactions: txStats?.total ?? 0,
    total_revenue: txStats?.revenue ?? 0,
    health_score: healthScore,
    period_from: from.toISOString(),
    period_to: to.toISOString(),
  });
});

function getDefaultFrom(): Date {
  const d = new Date();
  d.setDate(d.getDate() - 90);
  return d;
}

export default router;
