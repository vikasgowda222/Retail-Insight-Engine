import { Router, type IRouter } from "express";
import { db, sessionsTable, eventsTable, transactionsTable } from "@workspace/db";
import { sql } from "drizzle-orm";

const router: IRouter = Router();

router.get("/stores/:storeId/funnel", async (req, res): Promise<void> => {
  const storeId = Array.isArray(req.params.storeId) ? req.params.storeId[0] : req.params.storeId;
  const from = req.query.from ? new Date(req.query.from as string) : getDefaultFrom();
  const to = req.query.to ? new Date(req.query.to as string) : new Date();

  // Stage 1: Entries (unique visitors)
  const [entries] = await db
    .select({ count: sql<number>`count(distinct visitor_id)::int` })
    .from(eventsTable)
    .where(sql`store_id = ${storeId} AND event_type = 'ENTRY' AND is_staff = false AND timestamp >= ${from} AND timestamp <= ${to}`);

  // Stage 2: Zone visitors (entered at least one zone)
  const [zoneVisitors] = await db
    .select({ count: sql<number>`count(distinct visitor_id)::int` })
    .from(eventsTable)
    .where(sql`store_id = ${storeId} AND event_type = 'ZONE_ENTER' AND is_staff = false AND timestamp >= ${from} AND timestamp <= ${to}`);

  // Stage 3: Billing visitors
  const [billingVisitors] = await db
    .select({ count: sql<number>`count(distinct visitor_id)::int` })
    .from(eventsTable)
    .where(sql`store_id = ${storeId} AND (event_type = 'BILLING_QUEUE_JOIN' OR zone_id ILIKE '%billing%') AND is_staff = false AND timestamp >= ${from} AND timestamp <= ${to}`);

  // Stage 4: Purchasers (converted sessions)
  const [purchasers] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(sessionsTable)
    .where(sql`store_id = ${storeId} AND is_converted = true AND is_staff = false AND session_start >= ${from} AND session_start <= ${to}`);

  const entryCount = entries?.count ?? 0;
  const zoneCount = Math.min(zoneVisitors?.count ?? 0, entryCount);
  const billingCount = Math.min(billingVisitors?.count ?? 0, zoneCount || entryCount);
  const purchaseCount = Math.min(purchasers?.count ?? 0, billingCount || entryCount);

  const safe = (n: number) => entryCount > 0 ? n / entryCount : 0;

  const stages = [
    {
      stage: "entry",
      label: "Store Entry",
      count: entryCount,
      pct_of_entry: 100,
      drop_off_pct: entryCount > 0 ? Math.max(0, (entryCount - zoneCount) / entryCount * 100) : 0,
    },
    {
      stage: "zone_visit",
      label: "Zone Visit",
      count: zoneCount,
      pct_of_entry: safe(zoneCount) * 100,
      drop_off_pct: zoneCount > 0 ? Math.max(0, (zoneCount - billingCount) / zoneCount * 100) : 0,
    },
    {
      stage: "billing_visit",
      label: "Billing Visit",
      count: billingCount,
      pct_of_entry: safe(billingCount) * 100,
      drop_off_pct: billingCount > 0 ? Math.max(0, (billingCount - purchaseCount) / billingCount * 100) : 0,
    },
    {
      stage: "purchase",
      label: "Purchase",
      count: purchaseCount,
      pct_of_entry: safe(purchaseCount) * 100,
      drop_off_pct: 0,
    },
  ];

  const conversionRate = safe(purchaseCount);
  const leakagePct = entryCount > 0 ? (entryCount - purchaseCount) / entryCount * 100 : 0;
  const funnelEfficiency = entryCount > 0 && billingCount > 0
    ? purchaseCount / billingCount * 100
    : 0;

  res.json({
    store_id: storeId,
    stages,
    conversion_rate: conversionRate,
    leakage_pct: leakagePct,
    funnel_efficiency: funnelEfficiency,
  });
});

function getDefaultFrom(): Date {
  const d = new Date();
  d.setDate(d.getDate() - 90);
  return d;
}

export default router;
