import { Router, type IRouter } from "express";
import { db, eventsTable } from "@workspace/db";
import { sql } from "drizzle-orm";

const router: IRouter = Router();

router.get("/stores/:storeId/timeline", async (req, res): Promise<void> => {
  const storeId = Array.isArray(req.params.storeId) ? req.params.storeId[0] : req.params.storeId;
  const from = req.query.from ? new Date(req.query.from as string) : getDefaultFrom();
  const to = req.query.to ? new Date(req.query.to as string) : new Date();

  const hourlyStats = await db
    .select({
      hour: sql<string>`date_trunc('hour', timestamp)::text`,
      visitors: sql<number>`count(distinct case when event_type = 'ENTRY' and is_staff = false then visitor_id end)::int`,
      conversions: sql<number>`count(distinct case when event_type = 'BILLING_QUEUE_JOIN' and is_staff = false then visitor_id end)::int`,
      queueJoins: sql<number>`count(case when event_type = 'BILLING_QUEUE_JOIN' then 1 end)::int`,
    })
    .from(eventsTable)
    .where(sql`store_id = ${storeId} AND timestamp >= ${from} AND timestamp <= ${to}`)
    .groupBy(sql`date_trunc('hour', timestamp)`)
    .orderBy(sql`date_trunc('hour', timestamp)`);

  const points = hourlyStats.map(h => ({
    hour: h.hour,
    visitors: h.visitors,
    conversions: h.conversions,
    avg_queue_depth: h.queueJoins > 0 ? Math.max(1, Math.round(h.queueJoins / 3)) : 0,
  }));

  res.json({ store_id: storeId, points });
});

function getDefaultFrom(): Date {
  const d = new Date();
  d.setDate(d.getDate() - 90);
  return d;
}

export default router;
