import { pgTable, text, real, boolean, timestamp, integer, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const zonesTable = pgTable("zones", {
  zoneId: text("zone_id").primaryKey(),
  storeId: text("store_id").notNull(),
  cameraId: text("camera_id"),
  zoneName: text("zone_name").notNull(),
  zoneType: text("zone_type").notNull().default("shelf"), // shelf, display, billing, entry, foyer
  isRevenueZone: boolean("is_revenue_zone").notNull().default(true),
  // Layout position for heatmap (normalized 0-1)
  layoutX: real("layout_x").default(0),
  layoutY: real("layout_y").default(0),
  layoutWidth: real("layout_width").default(0.1),
  layoutHeight: real("layout_height").default(0.1),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertZoneSchema = createInsertSchema(zonesTable).omit({ createdAt: true });
export type InsertZone = z.infer<typeof insertZoneSchema>;
export type Zone = typeof zonesTable.$inferSelect;
