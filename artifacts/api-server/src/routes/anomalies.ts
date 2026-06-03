import { Router, type IRouter } from "express";
import { db, anomaliesTable, eventsTable, sessionsTable } from "@workspace/db";
import { sql, eq, isNull, and } from "drizzle-orm";
import { logger } from "../lib/logger";

const router: IRouter = Router();

router.get("/stores/:storeId/anomalies", async (req, res): Promise<void> => {
  const storeId = Array.isArray(req.params.storeId) ? req.params.storeId[0] : req.params.storeId;
  const severity = req.query.severity as string | undefined;
  const resolved = req.query.resolved === "true" ? true : req.query.resolved === "false" ? false : undefined;
  const limit = Math.min(parseInt(req.query.limit as string || "50"), 200);

  // Auto-detect anomalies from real data
  await detectAndStoreAnomalies(storeId);

  const conditions: any[] = [eq(anomaliesTable.storeId, storeId)];
  if (severity) conditions.push(eq(anomaliesTable.severity, severity.toUpperCase()));
  if (resolved === false) conditions.push(isNull(anomaliesTable.resolvedAt));
  if (resolved === true) conditions.push(sql`resolved_at IS NOT NULL`);

  const anomalies = await db
    .select()
    .from(anomaliesTable)
    .where(and(...conditions))
    .orderBy(sql`detected_at DESC`)
    .limit(limit);

  const [countResult] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(anomaliesTable)
    .where(and(...conditions));

  res.json({
    anomalies: anomalies.map(a => ({
      id: a.id,
      store_id: a.storeId,
      camera_id: a.cameraId,
      anomaly_type: a.anomalyType,
      severity: a.severity,
      confidence: a.confidence,
      detected_at: a.detectedAt?.toISOString(),
      resolved_at: a.resolvedAt?.toISOString() || null,
      description: a.description,
      root_cause: a.rootCause,
      impact: a.impact,
      suggested_action: a.suggestedAction,
      metadata: a.metadata,
    })),
    total: countResult?.count ?? 0,
  });
});

async function detectAndStoreAnomalies(storeId: string) {
  const now = new Date();
  const hour1Ago = new Date(now.getTime() - 60 * 60 * 1000);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  try {
    // Detect: Queue spike (high abandonment)
    const [queueStats] = await db
      .select({
        joins: sql<number>`count(*) filter (where event_type = 'BILLING_QUEUE_JOIN')::int`,
        abandons: sql<number>`count(*) filter (where event_type = 'BILLING_QUEUE_ABANDON')::int`,
      })
      .from(eventsTable)
      .where(sql`store_id = ${storeId} AND timestamp >= ${hour1Ago}`);

    if ((queueStats?.abandons ?? 0) > 3) {
      const abandonRate = (queueStats!.abandons / Math.max(1, queueStats!.joins)) * 100;
      if (abandonRate > 40) {
        await upsertAnomaly(storeId, 'QUEUE_SPIKE', 'HIGH', 0.85,
          `Queue abandonment rate is ${abandonRate.toFixed(0)}% in the last hour`,
          'Billing counter understaffed during peak traffic',
          `${queueStats!.abandons} customers abandoned queue, potential revenue loss`,
          'Open additional billing counter immediately'
        );
      }
    }

    // Detect: Conversion drop (low conversion)
    const [convStats] = await db
      .select({
        total: sql<number>`count(*)::int`,
        converted: sql<number>`count(*) filter (where is_converted = true)::int`,
      })
      .from(sessionsTable)
      .where(sql`store_id = ${storeId} AND is_staff = false AND session_start >= ${today}`);

    if ((convStats?.total ?? 0) > 10) {
      const rate = (convStats!.converted / convStats!.total) * 100;
      if (rate < 10) {
        await upsertAnomaly(storeId, 'CONVERSION_DROP', 'MEDIUM', 0.78,
          `Store conversion rate is ${rate.toFixed(1)}%, below 10% threshold`,
          'Possible product availability issues or staff disengagement',
          'Revenue leakage — high footfall not converting to purchases',
          'Review product availability and staff engagement in high-traffic zones'
        );
      }
    }

    // Detect: Camera health (stale feed)
    const recentEvents = await db
      .select({
        cameraId: eventsTable.cameraId,
        lastEvent: sql<string>`max(timestamp)::text`,
      })
      .from(eventsTable)
      .where(sql`store_id = ${storeId}`)
      .groupBy(eventsTable.cameraId);

    for (const cam of recentEvents) {
      const last = new Date(cam.lastEvent);
      const staleMins = (now.getTime() - last.getTime()) / 60000;
      if (staleMins > 30) {
        await upsertAnomaly(storeId, 'CAMERA_STALE', 'HIGH', 0.95,
          `Camera ${cam.cameraId} has not sent events for ${Math.round(staleMins)} minutes`,
          'Camera offline or network issue',
          'Blind spot in store monitoring — events may be lost',
          `Check camera ${cam.cameraId} connectivity and restart if needed`,
          cam.cameraId
        );
      }
    }
  } catch (err) {
    logger.warn({ err }, "Anomaly detection error");
  }
}

async function upsertAnomaly(
  storeId: string,
  type: string,
  severity: string,
  confidence: number,
  description: string,
  rootCause: string,
  impact: string,
  suggestedAction: string,
  cameraId?: string
) {
  // Check if similar unresolved anomaly exists in last 2 hours
  const [existing] = await db
    .select({ id: anomaliesTable.id })
    .from(anomaliesTable)
    .where(sql`store_id = ${storeId} AND anomaly_type = ${type} AND resolved_at IS NULL AND detected_at >= ${new Date(Date.now() - 2 * 60 * 60 * 1000)}`);

  if (!existing) {
    await db.insert(anomaliesTable).values({
      storeId,
      cameraId: cameraId || null,
      anomalyType: type,
      severity,
      confidence,
      description,
      rootCause,
      impact,
      suggestedAction,
      detectedAt: new Date(),
    });
  }
}

export default router;
