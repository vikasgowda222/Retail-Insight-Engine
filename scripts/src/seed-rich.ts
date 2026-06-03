/**
 * Rich synthetic data seeder for Purplle Store Intelligence demo.
 * Generates realistic analytics data across sessions, anomalies, and transactions.
 */
import { db, eventsTable, sessionsTable, transactionsTable, anomaliesTable, storesTable, zonesTable, camerasTable } from "@workspace/db";
import { sql } from "drizzle-orm";
import { v4 as uuidv4 } from "uuid";

const STORE_ID = "store_1076";
const BASE_DATE = new Date("2026-03-08T10:00:00Z");

// Brands from POS data
const BRANDS = ["Maybelline", "L'Oreal", "Lakme", "Nykaa", "Kay Beauty", "Faces Canada", "Colorbar", "Swiss Beauty"];
const ZONES = ["PURPLLE_MUM_1076_Z01", "PURPLLE_MUM_1076_Z02", "PURPLLE_MUM_1076_Z03", "ZONE_FRAGRANCE", "ZONE_MAKEUP", "ZONE_SKINCARE"];
const GENDER_DIST = ["F", "F", "F", "M", "F", "F", "M", "F"]; // ~75% female (beauty store)
const AGE_DIST = ["18-24", "25-34", "25-34", "35-44", "18-24", "25-34", "35-44", "45-54"];

function randomFrom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}
function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
function addMs(date: Date, ms: number): Date {
  return new Date(date.getTime() + ms);
}
function randomVisitorId(i: number): string {
  return `SIM_RICH_${i.toString().padStart(4, "0")}`;
}

async function seedSessions() {
  const VISITOR_COUNT = 120;
  console.log(`Seeding ${VISITOR_COUNT} visitor sessions for ${STORE_ID}...`);

  // 8-hour window: 10am to 6pm
  const windowMs = 8 * 60 * 60 * 1000;

  for (let i = 0; i < VISITOR_COUNT; i++) {
    const visitorId = randomVisitorId(i);
    const gender = randomFrom(GENDER_DIST);
    const ageBucket = randomFrom(AGE_DIST);
    const isReentry = Math.random() < 0.12;
    const entryOffset = randInt(0, windowMs);
    const sessionStart = addMs(BASE_DATE, entryOffset);
    const dwellMs = randInt(3 * 60 * 1000, 25 * 60 * 1000); // 3-25 min dwell
    const sessionEnd = addMs(sessionStart, dwellMs);
    const isStaff = false;
    const zonesVisited = Array.from({ length: randInt(1, 4) }, () => randomFrom(ZONES))
      .filter((v, i, a) => a.indexOf(v) === i); // dedupe
    const isConverted = Math.random() < 0.22; // 22% conversion rate
    const transactionAmount = isConverted ? randInt(200, 2800) : undefined;
    const groupId = Math.random() < 0.15 ? `GRP_${randInt(100, 999)}` : undefined;

    // Insert entry event
    await db.insert(eventsTable).values({
      eventId: uuidv4(),
      storeId: STORE_ID,
      cameraId: "cam1",
      visitorId,
      eventType: "ENTRY",
      timestamp: sessionStart,
      isStaff: false,
      confidence: 0.9,
      metadata: { gender_pred: gender, age_bucket: ageBucket, group_id: groupId || null },
    }).onConflictDoNothing();

    // Insert zone events
    let zoneTs = addMs(sessionStart, randInt(30_000, 180_000));
    for (const zone of zonesVisited) {
      const zoneDwell = randInt(30_000, 300_000);
      await db.insert(eventsTable).values({
        eventId: uuidv4(),
        storeId: STORE_ID,
        cameraId: "PURPLLE_MUM_1076_CAM4",
        visitorId,
        eventType: "ZONE_ENTER",
        timestamp: zoneTs,
        zoneId: zone,
        confidence: 0.87,
      }).onConflictDoNothing();

      await db.insert(eventsTable).values({
        eventId: uuidv4(),
        storeId: STORE_ID,
        cameraId: "PURPLLE_MUM_1076_CAM4",
        visitorId,
        eventType: "ZONE_EXIT",
        timestamp: addMs(zoneTs, zoneDwell),
        zoneId: zone,
        dwellMs: zoneDwell,
        confidence: 0.85,
      }).onConflictDoNothing();

      zoneTs = addMs(zoneTs, zoneDwell + randInt(10_000, 60_000));
    }

    // Billing queue (40% of visitors reach billing)
    const reachBilling = isConverted || Math.random() < 0.18;
    if (reachBilling) {
      const abandon = !isConverted && Math.random() < 0.35;
      const queueTs = addMs(sessionStart, dwellMs - randInt(60_000, 300_000));
      const waitMs = abandon ? randInt(90_000, 300_000) : randInt(30_000, 180_000);

      await db.insert(eventsTable).values({
        eventId: uuidv4(),
        storeId: STORE_ID,
        cameraId: "PURPLLE_MUM_1076_CAM6",
        visitorId,
        eventType: abandon ? "BILLING_QUEUE_ABANDON" : "BILLING_QUEUE_JOIN",
        timestamp: queueTs,
        zoneId: "PURPLLE_MUM_1076_Z_BILLING_01",
        dwellMs: waitMs,
        confidence: 0.93,
        metadata: {
          queue_depth: randInt(1, 6),
          abandoned: abandon,
          wait_seconds: Math.round(waitMs / 1000),
        },
      }).onConflictDoNothing();
    }

    // Exit event
    await db.insert(eventsTable).values({
      eventId: uuidv4(),
      storeId: STORE_ID,
      cameraId: "cam1",
      visitorId,
      eventType: "EXIT",
      timestamp: sessionEnd,
      dwellMs,
      confidence: 0.88,
    }).onConflictDoNothing();

    // Session record
    await db.insert(sessionsTable).values({
      visitorId,
      storeId: STORE_ID,
      sessionStart,
      sessionEnd,
      dwellMs,
      zonesVisited,
      isConverted,
      isStaff,
      isReentry,
      transactionAmount: transactionAmount ?? null,
      genderPred: gender,
      ageBucket,
      groupId: groupId ?? null,
    }).onConflictDoNothing();

    // Transaction record for converted sessions
    if (isConverted && transactionAmount) {
      await db.insert(transactionsTable).values({
        orderId: `ORD_RICH_${i.toString().padStart(4, "0")}`,
        storeId: STORE_ID,
        productId: `PRD_${randInt(1000, 9999)}`,
        brandName: randomFrom(BRANDS),
        totalAmount: transactionAmount,
        transactionAt: addMs(sessionEnd, -randInt(30_000, 120_000)),
        correlatedVisitorId: visitorId,
        correlationConfidence: 0.85,
      }).onConflictDoNothing();
    }
  }

  console.log(`Seeded ${VISITOR_COUNT} sessions with events.`);
}

async function seedAnomalies() {
  console.log("Seeding anomalies...");

  const anomalies = [
    {
      storeId: STORE_ID,
      anomalyType: "QUEUE_SPIKE",
      severity: "CRITICAL",
      confidence: 0.94,
      description: "Billing queue depth exceeded 8 persons for 12+ minutes during peak hour (2:30-2:45 PM)",
      rootCause: "Only 1 billing counter active during peak traffic window. Counter 2 staff at lunch break.",
      impact: "Estimated 14 customers abandoned queue. Revenue impact: ~₹28,000.",
      suggestedAction: "Enforce staggered lunch breaks. Auto-alert if queue depth >5 for >3 minutes.",
      detectedAt: addMs(BASE_DATE, 4.5 * 3600_000),
    },
    {
      storeId: STORE_ID,
      anomalyType: "CONVERSION_DROP",
      severity: "HIGH",
      confidence: 0.87,
      description: "Store conversion rate dropped to 8.3% between 12PM-2PM, vs 21% daily average.",
      rootCause: "Peak crowd reduces browsing quality. High zone congestion in Lipstick Aisle.",
      impact: "Approx ₹42,000 in missed revenue vs expected conversion at peak traffic.",
      suggestedAction: "Add floor staff during 12-2PM window to guide customers and reduce congestion.",
      detectedAt: addMs(BASE_DATE, 2 * 3600_000),
      resolvedAt: addMs(BASE_DATE, 6 * 3600_000),
    },
    {
      storeId: STORE_ID,
      anomalyType: "DEAD_ZONE",
      severity: "MEDIUM",
      confidence: 0.79,
      description: "Mens zone engagement rate at 4.2%, well below 15% benchmark for this floor area.",
      rootCause: "Product placement: Mens products located in back corner with poor lighting and signage.",
      impact: "Underutilized floor space. Low engagement on high-margin category.",
      suggestedAction: "Reposition Mens category to eye-level shelf near entry. Update signage.",
      detectedAt: addMs(BASE_DATE, 1 * 3600_000),
    },
    {
      storeId: STORE_ID,
      cameraId: "PURPLLE_MUM_1076_CAM4",
      anomalyType: "CAMERA_DEGRADED",
      severity: "MEDIUM",
      confidence: 0.91,
      description: "Camera CAM4 (Zone shelf) detection confidence dropped below 0.6 threshold for 8 minutes.",
      rootCause: "Temporary lens obstruction — likely customer walking too close to camera.",
      impact: "Zone visit data gap for PURPLLE_MUM_1076_Z03 (Lipstick Aisle).",
      suggestedAction: "Reposition camera mount 15° higher. Add protective casing.",
      detectedAt: addMs(BASE_DATE, 3 * 3600_000),
      resolvedAt: addMs(BASE_DATE, 3.15 * 3600_000),
    },
    {
      storeId: STORE_ID,
      anomalyType: "TRAFFIC_SPIKE",
      severity: "LOW",
      confidence: 0.82,
      description: "Entry traffic 43% above forecast between 5-6PM (Saturday evening surge).",
      rootCause: "Weekend foot traffic pattern. Likely correlated with nearby mall event.",
      impact: "Positive revenue impact. Staff may be understaffed for this volume.",
      suggestedAction: "Pre-position additional floor staff on Saturday 4-6PM shifts.",
      detectedAt: addMs(BASE_DATE, 7 * 3600_000),
    },
  ];

  for (const a of anomalies) {
    await db.insert(anomaliesTable).values(a as any).onConflictDoNothing();
  }

  console.log(`Seeded ${anomalies.length} anomalies.`);
}

async function main() {
  console.log("Starting rich data seed...");
  await seedSessions();
  await seedAnomalies();
  console.log("Rich data seed complete.");
  process.exit(0);
}

main().catch(e => { console.error(e); process.exit(1); });
