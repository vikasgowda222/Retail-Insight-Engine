import { Router, type IRouter } from "express";
import { db, eventsTable } from "@workspace/db";
import { sql } from "drizzle-orm";

const router: IRouter = Router();

router.get("/stores/:storeId/queue", async (req, res): Promise<void> => {
  const storeId = Array.isArray(req.params.storeId) ? req.params.storeId[0] : req.params.storeId;
  const from = req.query.from ? new Date(req.query.from as string) : getDefaultFrom();
  const to = req.query.to ? new Date(req.query.to as string) : new Date();

  const [queueJoins] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(eventsTable)
    .where(sql`store_id = ${storeId} AND event_type = 'BILLING_QUEUE_JOIN' AND timestamp >= ${from} AND timestamp <= ${to}`);

  const [queueAbandons] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(eventsTable)
    .where(sql`store_id = ${storeId} AND event_type = 'BILLING_QUEUE_ABANDON' AND timestamp >= ${from} AND timestamp <= ${to}`);

  // Queue depth from metadata
  const queueEvents = await db
    .select({
      timestamp: eventsTable.timestamp,
      metadata: eventsTable.metadata,
      dwellMs: eventsTable.dwellMs,
    })
    .from(eventsTable)
    .where(sql`store_id = ${storeId} AND event_type = 'BILLING_QUEUE_JOIN' AND timestamp >= ${from} AND timestamp <= ${to}`)
    .orderBy(eventsTable.timestamp);

  const joins = queueJoins?.count ?? 0;
  const abandons = queueAbandons?.count ?? 0;
  const abandonmentRate = joins > 0 ? abandons / joins : 0;

  let avgQueueDepth = 1;
  let peakQueueDepth = 1;
  let avgWaitMs = 120000; // default 2 min

  if (queueEvents.length > 0) {
    const depths = queueEvents.map(e => {
      const meta = e.metadata as any;
      return meta?.queue_depth || meta?.queue_position_at_join || 1;
    });
    avgQueueDepth = depths.reduce((a, b) => a + b, 0) / depths.length;
    peakQueueDepth = Math.max(...depths);

    const waits = queueEvents.map(e => e.dwellMs || 120000);
    avgWaitMs = waits.reduce((a, b) => a + b, 0) / waits.length;
  }

  // Build hourly timeline
  const hourlyData = await db
    .select({
      hour: sql<string>`date_trunc('hour', timestamp)::text`,
      joins: sql<number>`count(*)::int`,
      avgWait: sql<number>`coalesce(avg(dwell_ms), 120000)::int`,
    })
    .from(eventsTable)
    .where(sql`store_id = ${storeId} AND event_type = 'BILLING_QUEUE_JOIN' AND timestamp >= ${from} AND timestamp <= ${to}`)
    .groupBy(sql`date_trunc('hour', timestamp)`)
    .orderBy(sql`date_trunc('hour', timestamp)`);

  const timeline = hourlyData.map(h => ({
    timestamp: h.hour,
    queue_depth: Math.max(1, Math.round(h.joins / 3)),
    wait_ms: h.avgWait,
  }));

  const queueEfficiency = Math.max(0, 100 - (abandonmentRate * 100) - (Math.max(0, avgWaitMs - 180000) / 10000));
  const queueHealthScore = Math.min(100, Math.max(0, queueEfficiency));

  res.json({
    store_id: storeId,
    avg_queue_length: avgQueueDepth,
    avg_wait_ms: Math.round(avgWaitMs),
    abandonment_rate: abandonmentRate,
    peak_queue_depth: peakQueueDepth,
    total_queue_joins: joins,
    total_abandonments: abandons,
    queue_efficiency: queueEfficiency,
    queue_health_score: queueHealthScore,
    timeline,
  });
});

function getDefaultFrom(): Date {
  const d = new Date();
  d.setDate(d.getDate() - 90);
  return d;
}

export default router;
