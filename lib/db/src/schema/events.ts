import { pgTable, text, real, boolean, timestamp, integer, jsonb, serial, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const eventsTable = pgTable("events", {
  id: serial("id").primaryKey(),
  eventId: text("event_id").notNull().unique(),
  storeId: text("store_id").notNull(),
  cameraId: text("camera_id").notNull(),
  visitorId: text("visitor_id").notNull(),
  eventType: text("event_type").notNull(), // ENTRY, EXIT, ZONE_ENTER, ZONE_EXIT, ZONE_DWELL, BILLING_QUEUE_JOIN, BILLING_QUEUE_ABANDON, REENTRY
  timestamp: timestamp("timestamp").notNull(),
  zoneId: text("zone_id"),
  dwellMs: integer("dwell_ms"),
  isStaff: boolean("is_staff").notNull().default(false),
  confidence: real("confidence").notNull().default(1.0),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  storeIdIdx: index("events_store_id_idx").on(table.storeId),
  visitorIdIdx: index("events_visitor_id_idx").on(table.visitorId),
  timestampIdx: index("events_timestamp_idx").on(table.timestamp),
  eventTypeIdx: index("events_event_type_idx").on(table.eventType),
  storeTimestampIdx: index("events_store_timestamp_idx").on(table.storeId, table.timestamp),
}));

export const insertEventSchema = createInsertSchema(eventsTable).omit({ id: true, createdAt: true });
export type InsertEvent = z.infer<typeof insertEventSchema>;
export type Event = typeof eventsTable.$inferSelect;
