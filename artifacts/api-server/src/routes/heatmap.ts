import { Router, type IRouter } from "express";
import { db, eventsTable, zonesTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";

const router: IRouter = Router();

router.get("/stores/:storeId/heatmap", async (req, res): Promise<void> => {
  const storeId = Array.isArray(req.params.storeId) ? req.params.storeId[0] : req.params.storeId;
  const heatmapType = (req.query.type as string) || "dwell";
  const from = req.query.from ? new Date(req.query.from as string) : getDefaultFrom();
  const to = req.query.to ? new Date(req.query.to as string) : new Date();

  const zones = await db.select().from(zonesTable).where(eq(zonesTable.storeId, storeId));

  // Get per-zone metrics
  const zoneMetrics = await db
    .select({
      zoneId: eventsTable.zoneId,
      visitorCount: sql<number>`count(distinct visitor_id)::int`,
      totalDwell: sql<number>`coalesce(sum(dwell_ms), 0)::bigint`,
      avgDwell: sql<number>`coalesce(avg(dwell_ms), 0)::int`,
    })
    .from(eventsTable)
    .where(sql`store_id = ${storeId} AND zone_id IS NOT NULL AND is_staff = false AND timestamp >= ${from} AND timestamp <= ${to}`)
    .groupBy(eventsTable.zoneId);

  const metricsMap = new Map(zoneMetrics.map(m => [m.zoneId, m]));

  let cells = [];

  if (zones.length > 0) {
    // Use configured zone positions
    cells = zones.map((zone, i) => {
      const metrics = metricsMap.get(zone.zoneId);
      const value = heatmapType === "dwell"
        ? (metrics?.totalDwell ?? 0) / 1000  // seconds
        : heatmapType === "traffic"
          ? (metrics?.visitorCount ?? 0)
          : (metrics?.visitorCount ?? 0);  // conversion approximated as traffic for now

      return {
        zone_id: zone.zoneId,
        zone_name: zone.zoneName,
        x: zone.layoutX ?? getDefaultX(i, zones.length),
        y: zone.layoutY ?? getDefaultY(i, zones.length),
        width: zone.layoutWidth ?? 0.15,
        height: zone.layoutHeight ?? 0.12,
        value,
        normalized: 0,  // filled below
      };
    });
  } else {
    // Generate from event data with estimated positions
    const zoneList = Array.from(metricsMap.entries());
    cells = zoneList.map(([zoneId, metrics], i) => {
      const value = heatmapType === "dwell"
        ? (metrics.totalDwell ?? 0) / 1000
        : (metrics.visitorCount ?? 0);

      return {
        zone_id: zoneId || `zone_${i}`,
        zone_name: formatZoneName(zoneId || `Zone ${i}`),
        x: getDefaultX(i, zoneList.length),
        y: getDefaultY(i, zoneList.length),
        width: 0.15,
        height: 0.12,
        value,
        normalized: 0,
      };
    });
  }

  // Normalize values 0-1
  const maxVal = Math.max(...cells.map(c => c.value), 1);
  cells = cells.map(c => ({ ...c, normalized: c.value / maxVal }));

  res.json({
    store_id: storeId,
    type: heatmapType,
    cells,
    max_value: maxVal,
    layout_width: 1.0,
    layout_height: 1.0,
  });
});

function getDefaultX(i: number, total: number): number {
  const cols = Math.ceil(Math.sqrt(total));
  return ((i % cols) / cols) + 0.05;
}

function getDefaultY(i: number, total: number): number {
  const cols = Math.ceil(Math.sqrt(total));
  return (Math.floor(i / cols) / Math.ceil(total / cols)) + 0.05;
}

function formatZoneName(zoneId: string): string {
  return zoneId
    .replace(/^(PURPLLE_[A-Z]+_\d+_)?/, '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase());
}

function getDefaultFrom(): Date {
  const d = new Date();
  d.setDate(d.getDate() - 90);
  return d;
}

export default router;
