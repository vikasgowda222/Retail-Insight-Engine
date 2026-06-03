import { pgTable, text, real, boolean, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const camerasTable = pgTable("cameras", {
  cameraId: text("camera_id").primaryKey(),
  storeId: text("store_id").notNull(),
  cameraType: text("camera_type").notNull().default("zone"), // entry, zone, billing
  status: text("status").notNull().default("healthy"),
  lastEventAt: timestamp("last_event_at"),
  eventCount: integer("event_count").notNull().default(0),
  fpsEstimate: real("fps_estimate"),
  uptimePct: real("uptime_pct").notNull().default(100),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertCameraSchema = createInsertSchema(camerasTable).omit({ createdAt: true, updatedAt: true });
export type InsertCamera = z.infer<typeof insertCameraSchema>;
export type Camera = typeof camerasTable.$inferSelect;
