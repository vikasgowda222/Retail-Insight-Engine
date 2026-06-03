import { Router, type IRouter } from "express";
import { db, storesTable, eventsTable, sessionsTable } from "@workspace/db";
import { eq, sql, desc } from "drizzle-orm";

const router: IRouter = Router();

router.get("/stores", async (req, res): Promise<void> => {
  const stores = await db.select().from(storesTable).orderBy(storesTable.storeId);

  // Enrich with today's quick stats
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const enriched = await Promise.all(stores.map(async (store) => {
    const [visitorCount] = await db
      .select({ count: sql<number>`count(distinct visitor_id)::int` })
      .from(eventsTable)
      .where(sql`store_id = ${store.storeId} AND event_type = 'ENTRY' AND timestamp >= ${today} AND is_staff = false`);

    const [sessionStats] = await db
      .select({
        total: sql<number>`count(*)::int`,
        converted: sql<number>`count(*) filter (where is_converted = true)::int`,
      })
      .from(sessionsTable)
      .where(sql`store_id = ${store.storeId} AND session_start >= ${today} AND is_staff = false`);

    const visitors = visitorCount?.count ?? 0;
    const converted = sessionStats?.converted ?? 0;
    const total = sessionStats?.total ?? 0;
    const conversionRate = total > 0 ? converted / total : 0;

    // Simple health score
    const healthScore = Math.min(100, Math.round(
      50 + (conversionRate * 100 * 0.3) + (Math.min(visitors, 100) * 0.2)
    ));

    return {
      store_id: store.storeId,
      name: store.name,
      city: store.city,
      status: store.status,
      total_visitors_today: visitors,
      conversion_rate: conversionRate,
      health_score: healthScore,
    };
  }));

  res.json({ stores: enriched });
});

export default router;
