import { db, storesTable, zonesTable, camerasTable, eventsTable, sessionsTable, transactionsTable } from "@workspace/db";
import { sql, eq } from "drizzle-orm";
import { v4 as uuidv4 } from "uuid";
import fs from "fs";
import path from "path";
import { logger } from "./logger";

const WORKSPACE_ROOT = path.resolve(process.cwd(), "..", "..");
const ATTACHED_ASSETS = path.join(WORKSPACE_ROOT, "attached_assets");

export async function seedFromSampleData(): Promise<{ files: number; events: number; stores: string[] }> {
  let filesProcessed = 0;
  let eventsInserted = 0;
  const storesProcessed: string[] = [];

  // 1. Ensure stores exist
  await ensureStores();

  // 2. Process sample_events.jsonl
  const sampleEventsPath = path.join(ATTACHED_ASSETS, "sample_eventsbe42122_1780464849898.jsonl");
  if (fs.existsSync(sampleEventsPath)) {
    const lines = fs.readFileSync(sampleEventsPath, "utf-8").split("\n").filter(Boolean);
    for (const line of lines) {
      try {
        const raw = JSON.parse(line);
        const inserted = await processRawEvent(raw);
        if (inserted) eventsInserted++;
      } catch (e) {
        logger.warn({ e }, "Failed to parse sample event");
      }
    }
    filesProcessed++;
    storesProcessed.push("store_1076");
    logger.info({ count: lines.length }, "Processed sample events JSONL");
  }

  // 3. Process POS transactions
  const posPath = path.join(ATTACHED_ASSETS, "POS_-_sample_transactionsb1e826f_1780464849898.csv");
  if (fs.existsSync(posPath)) {
    await processPOSTransactions(posPath);
    filesProcessed++;
    logger.info("Processed POS transactions CSV");
  }

  // 4. Generate synthetic sessions from events
  await generateSessionsFromEvents();

  // 5. Correlate POS transactions with sessions
  await correlatePOSWithSessions();

  return { files: filesProcessed, events: eventsInserted, stores: storesProcessed };
}

async function ensureStores() {
  const stores = [
    { storeId: "store_1076", name: "Purplle Mumbai 1076", city: "Mumbai", status: "active" },
    { storeId: "ST1008", name: "Purplle Store 1008", city: "Bangalore", status: "active" },
    { storeId: "ST1076", name: "Purplle Mumbai 1076 (Alt)", city: "Mumbai", status: "active" },
  ];

  for (const store of stores) {
    await db.insert(storesTable).values(store).onConflictDoNothing();
  }

  // Zones for store_1076
  const zones = [
    { zoneId: "PURPLLE_MUM_1076_Z01", storeId: "store_1076", zoneName: "Left Shelf", zoneType: "shelf", isRevenueZone: true, layoutX: 0.05, layoutY: 0.1, layoutWidth: 0.18, layoutHeight: 0.15 },
    { zoneId: "PURPLLE_MUM_1076_Z02", storeId: "store_1076", zoneName: "Center Display", zoneType: "display", isRevenueZone: true, layoutX: 0.3, layoutY: 0.3, layoutWidth: 0.2, layoutHeight: 0.2 },
    { zoneId: "PURPLLE_MUM_1076_Z03", storeId: "store_1076", zoneName: "Lipstick Aisle", zoneType: "shelf", isRevenueZone: true, layoutX: 0.55, layoutY: 0.1, layoutWidth: 0.18, layoutHeight: 0.15 },
    { zoneId: "PURPLLE_MUM_1076_Z_BILLING_01", storeId: "store_1076", zoneName: "Billing Counter Queue", zoneType: "billing", isRevenueZone: true, layoutX: 0.75, layoutY: 0.3, layoutWidth: 0.2, layoutHeight: 0.25 },
    { zoneId: "ZONE_FRAGRANCE", storeId: "store_1076", zoneName: "Fragrance", zoneType: "shelf", isRevenueZone: true, layoutX: 0.05, layoutY: 0.55, layoutWidth: 0.15, layoutHeight: 0.15 },
    { zoneId: "ZONE_MAKEUP", storeId: "store_1076", zoneName: "Makeup", zoneType: "display", isRevenueZone: true, layoutX: 0.28, layoutY: 0.55, layoutWidth: 0.2, layoutHeight: 0.15 },
    { zoneId: "ZONE_SKINCARE", storeId: "store_1076", zoneName: "Skincare", zoneType: "shelf", isRevenueZone: true, layoutX: 0.55, layoutY: 0.55, layoutWidth: 0.18, layoutHeight: 0.15 },
    { zoneId: "ZONE_MENS", storeId: "store_1076", zoneName: "Mens", zoneType: "shelf", isRevenueZone: true, layoutX: 0.05, layoutY: 0.75, layoutWidth: 0.15, layoutHeight: 0.15 },
  ];

  for (const zone of zones) {
    await db.insert(zonesTable).values(zone).onConflictDoNothing();
  }

  // Cameras
  const cameras = [
    { cameraId: "cam1", storeId: "store_1076", cameraType: "entry", uptimePct: 99.2 },
    { cameraId: "PURPLLE_MUM_1076_CAM2", storeId: "store_1076", cameraType: "zone", uptimePct: 98.5 },
    { cameraId: "PURPLLE_MUM_1076_CAM4", storeId: "store_1076", cameraType: "zone", uptimePct: 97.8 },
    { cameraId: "PURPLLE_MUM_1076_CAM6", storeId: "store_1076", cameraType: "billing", uptimePct: 99.9 },
  ];

  for (const cam of cameras) {
    await db.insert(camerasTable).values(cam).onConflictDoNothing();
  }
}

async function processRawEvent(raw: any): Promise<boolean> {
  const eventType = normalizeEventType(raw.event_type);
  if (!eventType) return false;

  const storeId = raw.store_code || raw.store_id || raw.store || "store_1076";
  const cameraId = raw.camera_id || raw.cam_id || "cam1";
  const visitorId = raw.id_token || raw.track_id?.toString() || uuidv4();
  const timestamp = new Date(raw.event_timestamp || raw.event_time || raw.queue_join_ts || new Date());
  const zoneId = raw.zone_id || null;

  // For queue events, compute dwell from queue timestamps
  let dwellMs: number | null = null;
  if (raw.queue_exit_ts && raw.queue_join_ts) {
    dwellMs = new Date(raw.queue_exit_ts).getTime() - new Date(raw.queue_join_ts).getTime();
  } else if (raw.dwell_ms) {
    dwellMs = raw.dwell_ms;
  }

  const metadata: any = {};
  if (raw.queue_position_at_join) metadata.queue_depth = raw.queue_position_at_join;
  if (raw.wait_seconds) metadata.wait_seconds = raw.wait_seconds;
  if (raw.abandoned !== undefined) metadata.abandoned = raw.abandoned;
  if (raw.group_id) metadata.group_id = raw.group_id;
  if (raw.group_size) metadata.group_size = raw.group_size;
  if (raw.zone_hotspot_x) { metadata.x = raw.zone_hotspot_x; metadata.y = raw.zone_hotspot_y; }

  const eventId = raw.event_id || raw.queue_event_id || uuidv4();

  try {
    await db.insert(eventsTable).values({
      eventId,
      storeId: normalizeStoreId(storeId),
      cameraId,
      visitorId: visitorId.toString(),
      eventType,
      timestamp,
      zoneId,
      dwellMs,
      isStaff: raw.is_staff ?? false,
      confidence: raw.confidence || 0.9,
      metadata: Object.keys(metadata).length > 0 ? metadata : null,
    }).onConflictDoNothing();
    return true;
  } catch {
    return false;
  }
}

function normalizeEventType(type: string): string | null {
  const t = type.toLowerCase().replace(/[_-]/g, "_");
  const map: Record<string, string> = {
    entry: "ENTRY",
    exit: "EXIT",
    zone_entered: "ZONE_ENTER",
    zone_enter: "ZONE_ENTER",
    zone_exited: "ZONE_EXIT",
    zone_exit: "ZONE_EXIT",
    zone_dwell: "ZONE_DWELL",
    billing_queue_join: "BILLING_QUEUE_JOIN",
    queue_completed: "BILLING_QUEUE_JOIN",
    queue_abandoned: "BILLING_QUEUE_ABANDON",
    billing_queue_abandon: "BILLING_QUEUE_ABANDON",
    reentry: "REENTRY",
    re_entry: "REENTRY",
  };
  return map[t] || null;
}

function normalizeStoreId(storeId: string): string {
  if (storeId.startsWith("store_")) return storeId;
  if (storeId.startsWith("ST")) return storeId;
  return storeId;
}

async function processPOSTransactions(filePath: string) {
  const content = fs.readFileSync(filePath, "utf-8");
  const lines = content.split("\n").filter(Boolean);
  const header = lines[0].split(",");

  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split(",");
    const row: Record<string, string> = {};
    header.forEach((h, idx) => { row[h.trim()] = (values[idx] || "").trim(); });

    try {
      const dateStr = row.order_date; // "10-04-2026"
      const timeStr = row.order_time; // "12:15:05"
      const [day, month, year] = dateStr.split("-");
      const txAt = new Date(`${year}-${month}-${day}T${timeStr}Z`);

      await db.insert(transactionsTable).values({
        orderId: row.order_id,
        storeId: row.store_id || "ST1008",
        productId: row.product_id,
        brandName: row.brand_name,
        totalAmount: parseFloat(row.total_amount) || 0,
        transactionAt: txAt,
      }).onConflictDoNothing();
    } catch (e) {
      // skip malformed rows
    }
  }
}

export async function generateSessionsFromEvents() {
  // Build sessions from ENTRY/EXIT events
  const entries = await db
    .select()
    .from(eventsTable)
    .where(sql`event_type = 'ENTRY' AND NOT EXISTS (
      SELECT 1 FROM sessions WHERE visitor_id = events.visitor_id AND store_id = events.store_id
    )`)
    .limit(500);

  for (const entry of entries) {
    // Find matching EXIT
    const [exit] = await db
      .select()
      .from(eventsTable)
      .where(sql`visitor_id = ${entry.visitorId} AND store_id = ${entry.storeId} AND event_type = 'EXIT' AND timestamp > ${entry.timestamp}`)
      .limit(1);

    // Find zones visited
    const zoneEvents = await db
      .select()
      .from(eventsTable)
      .where(sql`visitor_id = ${entry.visitorId} AND store_id = ${entry.storeId} AND event_type = 'ZONE_ENTER' AND timestamp >= ${entry.timestamp}`)
      .limit(20);

    const zonesVisited = [...new Set(zoneEvents.map(z => z.zoneId).filter(Boolean))] as string[];

    const sessionEnd = exit?.timestamp || null;
    const dwellMs = sessionEnd ? sessionEnd.getTime() - entry.timestamp.getTime() : null;

    // Check for billing queue join
    const [billingEvent] = await db
      .select()
      .from(eventsTable)
      .where(sql`visitor_id = ${entry.visitorId} AND store_id = ${entry.storeId} AND event_type = 'BILLING_QUEUE_JOIN'`);

    // Check for reentry
    const [reentryEvent] = await db
      .select()
      .from(eventsTable)
      .where(sql`visitor_id = ${entry.visitorId} AND store_id = ${entry.storeId} AND event_type = 'REENTRY'`);

    await db.insert(sessionsTable).values({
      visitorId: entry.visitorId,
      storeId: entry.storeId,
      sessionStart: entry.timestamp,
      sessionEnd,
      dwellMs,
      zonesVisited,
      isConverted: false, // updated after POS correlation
      isStaff: entry.isStaff,
      isReentry: !!reentryEvent,
    }).onConflictDoNothing();
  }
}

export async function correlatePOSWithSessions() {
  // For each transaction, find sessions within 5-minute window in billing zone
  const transactions = await db
    .select()
    .from(transactionsTable)
    .where(sql`correlated_visitor_id IS NULL`)
    .limit(200);

  for (const tx of transactions) {
    const windowStart = new Date(tx.transactionAt.getTime() - 5 * 60 * 1000);
    const windowEnd = tx.transactionAt;

    // Find visitors in billing zone during this window
    const [billingVisit] = await db
      .select({ visitorId: eventsTable.visitorId })
      .from(eventsTable)
      .where(sql`store_id = ${tx.storeId} AND event_type = 'BILLING_QUEUE_JOIN' AND timestamp >= ${windowStart} AND timestamp <= ${windowEnd} AND is_staff = false`)
      .limit(1);

    if (billingVisit) {
      // Mark as converted
      await db.update(sessionsTable)
        .set({ isConverted: true, transactionAmount: tx.totalAmount, transactionId: tx.transactionId })
        .where(sql`visitor_id = ${billingVisit.visitorId} AND store_id = ${tx.storeId}`);

      await db.update(transactionsTable)
        .set({ correlatedVisitorId: billingVisit.visitorId, correlationConfidence: 0.8 })
        .where(sql`id = ${tx.id}`);
    }
  }
}
