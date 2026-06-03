import { Router, type IRouter } from "express";
import { db, sessionsTable, eventsTable } from "@workspace/db";
import { sql, desc } from "drizzle-orm";

const router: IRouter = Router();

router.get("/stores/:storeId/visitors", async (req, res): Promise<void> => {
  const storeId = Array.isArray(req.params.storeId) ? req.params.storeId[0] : req.params.storeId;
  const from = req.query.from ? new Date(req.query.from as string) : getDefaultFrom();
  const to = req.query.to ? new Date(req.query.to as string) : new Date();
  const limit = Math.min(parseInt(req.query.limit as string || "50"), 200);

  const sessions = await db
    .select()
    .from(sessionsTable)
    .where(sql`store_id = ${storeId} AND is_staff = false AND session_start >= ${from} AND session_start <= ${to}`)
    .orderBy(desc(sessionsTable.sessionStart))
    .limit(limit);

  const [stats] = await db
    .select({
      total: sql<number>`count(*)::int`,
      returning: sql<number>`count(*) filter (where is_reentry = true)::int`,
      avgDwell: sql<number>`coalesce(avg(dwell_ms), 0)::int`,
    })
    .from(sessionsTable)
    .where(sql`store_id = ${storeId} AND is_staff = false AND session_start >= ${from} AND session_start <= ${to}`);

  // Demographics from events
  const genderStats = await db
    .select({
      gender: sessionsTable.genderPred,
      count: sql<number>`count(*)::int`,
    })
    .from(sessionsTable)
    .where(sql`store_id = ${storeId} AND is_staff = false AND gender_pred IS NOT NULL AND session_start >= ${from} AND session_start <= ${to}`)
    .groupBy(sessionsTable.genderPred);

  const ageStats = await db
    .select({
      ageBucket: sessionsTable.ageBucket,
      count: sql<number>`count(*)::int`,
    })
    .from(sessionsTable)
    .where(sql`store_id = ${storeId} AND is_staff = false AND age_bucket IS NOT NULL AND session_start >= ${from} AND session_start <= ${to}`)
    .groupBy(sessionsTable.ageBucket);

  const genderDistribution: Record<string, number> = {};
  for (const g of genderStats) {
    if (g.gender) genderDistribution[g.gender] = g.count;
  }

  const ageDistribution: Record<string, number> = {};
  for (const a of ageStats) {
    if (a.ageBucket) ageDistribution[a.ageBucket] = a.count;
  }

  const formattedSessions = sessions.map(s => ({
    visitor_id: s.visitorId,
    entry_time: s.sessionStart?.toISOString(),
    exit_time: s.sessionEnd?.toISOString() || null,
    dwell_ms: s.dwellMs,
    zones_visited: (s.zonesVisited as string[]) || [],
    is_converted: s.isConverted,
    is_staff: s.isStaff,
    is_reentry: s.isReentry,
    transaction_amount: s.transactionAmount || null,
    gender_pred: s.genderPred || null,
    age_bucket: s.ageBucket || null,
  }));

  res.json({
    store_id: storeId,
    total_visitors: stats?.total ?? 0,
    returning_visitors: stats?.returning ?? 0,
    avg_dwell_ms: stats?.avgDwell ?? 0,
    sessions: formattedSessions,
    demographics: {
      gender_distribution: genderDistribution,
      age_distribution: ageDistribution,
      group_visits: 0,
    },
  });
});

function getDefaultFrom(): Date {
  const d = new Date();
  d.setDate(d.getDate() - 90);
  return d;
}

export default router;
