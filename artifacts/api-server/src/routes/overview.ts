import { Router, type IRouter } from "express";
import { db, storesTable, sessionsTable, transactionsTable, anomaliesTable, eventsTable } from "@workspace/db";
import { sql, isNull } from "drizzle-orm";

const router: IRouter = Router();

router.get("/overview", async (req, res): Promise<void> => {
  const from = req.query.from ? new Date(req.query.from as string) : getDefaultFrom();
  const to = req.query.to ? new Date(req.query.to as string) : new Date();

  const stores = await db.select().from(storesTable);

  const storeOverviews = await Promise.all(stores.map(async (store) => {
    const [sessionStats] = await db
      .select({
        total: sql<number>`count(*)::int`,
        converted: sql<number>`count(*) filter (where is_converted = true)::int`,
        avgDwell: sql<number>`coalesce(avg(dwell_ms), 0)::int`,
      })
      .from(sessionsTable)
      .where(sql`store_id = ${store.storeId} AND is_staff = false AND session_start >= ${from} AND session_start <= ${to}`);

    const [anomalyCount] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(anomaliesTable)
      .where(sql`store_id = ${store.storeId} AND resolved_at IS NULL`);

    const total = sessionStats?.total ?? 0;
    const converted = sessionStats?.converted ?? 0;
    const convRate = total > 0 ? converted / total : 0;
    const avgDwell = sessionStats?.avgDwell ?? 0;
    const anomalies = anomalyCount?.count ?? 0;

    const healthScore = Math.min(100, Math.round(
      (convRate * 100 * 0.4) +
      (Math.min(avgDwell / 300000, 1) * 100 * 0.2) +
      (Math.max(0, 1 - anomalies / 5) * 100 * 0.2) +
      30
    ));

    const status = healthScore >= 80 ? 'healthy' : healthScore >= 60 ? 'warning' : 'critical';

    return {
      store_id: store.storeId,
      name: store.name,
      city: store.city || null,
      unique_visitors: total,
      conversion_rate: convRate,
      avg_dwell_ms: avgDwell,
      anomaly_count: anomalies,
      health_score: healthScore,
      status,
    };
  }));

  const [txStats] = await db
    .select({
      total: sql<number>`count(*)::int`,
      revenue: sql<number>`coalesce(sum(total_amount), 0)::float`,
    })
    .from(transactionsTable)
    .where(sql`transaction_at >= ${from} AND transaction_at <= ${to}`);

  const [activeAnomalies] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(anomaliesTable)
    .where(isNull(anomaliesTable.resolvedAt));

  const totalVisitors = storeOverviews.reduce((s, x) => s + x.unique_visitors, 0);
  const totalConversions = storeOverviews.reduce((s, x) => s + Math.round(x.unique_visitors * x.conversion_rate), 0);
  const avgConvRate = storeOverviews.length > 0
    ? storeOverviews.reduce((s, x) => s + x.conversion_rate, 0) / storeOverviews.length
    : 0;

  const topStore = storeOverviews.sort((a, b) => b.health_score - a.health_score)[0];

  res.json({
    total_visitors: totalVisitors,
    total_conversions: totalConversions,
    avg_conversion_rate: avgConvRate,
    total_revenue: txStats?.revenue ?? 0,
    active_anomalies: activeAnomalies?.count ?? 0,
    stores: storeOverviews,
    top_performing_store: topStore?.store_id || null,
    generated_at: new Date().toISOString(),
  });
});

function getDefaultFrom(): Date {
  const d = new Date();
  d.setDate(d.getDate() - 90);
  return d;
}

export default router;
