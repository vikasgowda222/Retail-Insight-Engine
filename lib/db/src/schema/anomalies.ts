import { pgTable, text, real, boolean, timestamp, integer, jsonb, serial, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const anomaliesTable = pgTable("anomalies", {
  id: serial("id").primaryKey(),
  storeId: text("store_id").notNull(),
  cameraId: text("camera_id"),
  anomalyType: text("anomaly_type").notNull(), // QUEUE_SPIKE, CONVERSION_DROP, DEAD_ZONE, CAMERA_FAILURE, TRAFFIC_DROP, etc.
  severity: text("severity").notNull().default("MEDIUM"), // CRITICAL, HIGH, MEDIUM, LOW
  confidence: real("confidence").notNull().default(0.8),
  detectedAt: timestamp("detected_at").notNull().defaultNow(),
  resolvedAt: timestamp("resolved_at"),
  description: text("description").notNull(),
  rootCause: text("root_cause"),
  impact: text("impact"),
  suggestedAction: text("suggested_action"),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  storeIdIdx: index("anomalies_store_id_idx").on(table.storeId),
  severityIdx: index("anomalies_severity_idx").on(table.severity),
  detectedAtIdx: index("anomalies_detected_at_idx").on(table.detectedAt),
}));

export const insertAnomalySchema = createInsertSchema(anomaliesTable).omit({ id: true, createdAt: true });
export type InsertAnomaly = z.infer<typeof insertAnomalySchema>;
export type Anomaly = typeof anomaliesTable.$inferSelect;
