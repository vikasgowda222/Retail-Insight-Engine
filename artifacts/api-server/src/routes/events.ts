import { Router, type IRouter } from "express";
import { db, eventsTable, camerasTable } from "@workspace/db";
import { eq, desc, and, gte, lte, sql } from "drizzle-orm";
import { v4 as uuidv4 } from "uuid";

const router: IRouter = Router();

router.post("/events/ingest", async (req, res): Promise<void> => {
  const body = req.body;
  if (!body.store_id || !body.camera_id || !body.visitor_id || !body.event_type || !body.timestamp) {
    res.status(400).json({ error: "Missing required fields: store_id, camera_id, visitor_id, event_type, timestamp" });
    return;
  }

  const eventId = body.event_id || uuidv4();
  const timestamp = new Date(body.timestamp);

  const [event] = await db.insert(eventsTable).values({
    eventId,
    storeId: body.store_id,
    cameraId: body.camera_id,
    visitorId: body.visitor_id,
    eventType: body.event_type.toUpperCase(),
    timestamp,
    zoneId: body.zone_id || null,
    dwellMs: body.dwell_ms || null,
    isStaff: body.is_staff ?? false,
    confidence: body.confidence ?? 1.0,
    metadata: body.metadata || null,
  }).onConflictDoNothing().returning();

  // Update camera last_event_at
  await db.update(camerasTable)
    .set({ lastEventAt: timestamp, updatedAt: new Date() })
    .where(eq(camerasTable.cameraId, body.camera_id));

  if (!event) {
    // Duplicate event_id — return existing
    const [existing] = await db.select().from(eventsTable).where(eq(eventsTable.eventId, eventId));
    res.status(201).json(formatEvent(existing));
    return;
  }

  res.status(201).json(formatEvent(event));
});

router.get("/events", async (req, res): Promise<void> => {
  const storeId = req.query.store_id as string | undefined;
  const eventType = req.query.event_type as string | undefined;
  const limit = Math.min(parseInt(req.query.limit as string || "100"), 500);
  const offset = parseInt(req.query.offset as string || "0");

  const conditions = [];
  if (storeId) conditions.push(eq(eventsTable.storeId, storeId));
  if (eventType) conditions.push(eq(eventsTable.eventType, eventType.toUpperCase()));

  const [events, countResult] = await Promise.all([
    db.select().from(eventsTable)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(eventsTable.timestamp))
      .limit(limit)
      .offset(offset),
    db.select({ count: sql<number>`count(*)::int` }).from(eventsTable)
      .where(conditions.length > 0 ? and(...conditions) : undefined),
  ]);

  res.json({
    events: events.map(formatEvent),
    total: countResult[0]?.count ?? 0,
  });
});

function formatEvent(e: any) {
  return {
    id: e.id,
    event_id: e.eventId,
    store_id: e.storeId,
    camera_id: e.cameraId,
    visitor_id: e.visitorId,
    event_type: e.eventType,
    timestamp: e.timestamp?.toISOString(),
    zone_id: e.zoneId,
    dwell_ms: e.dwellMs,
    is_staff: e.isStaff,
    confidence: e.confidence,
    metadata: e.metadata,
    created_at: e.createdAt?.toISOString(),
  };
}

export default router;
