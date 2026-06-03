import { pgTable, text, real, boolean, timestamp, integer, jsonb, serial, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const sessionsTable = pgTable("sessions", {
  id: serial("id").primaryKey(),
  visitorId: text("visitor_id").notNull(),
  storeId: text("store_id").notNull(),
  sessionStart: timestamp("session_start").notNull(),
  sessionEnd: timestamp("session_end"),
  dwellMs: integer("dwell_ms"),
  zonesVisited: jsonb("zones_visited").$type<string[]>().default([]),
  isConverted: boolean("is_converted").notNull().default(false),
  isStaff: boolean("is_staff").notNull().default(false),
  isReentry: boolean("is_reentry").notNull().default(false),
  transactionAmount: real("transaction_amount"),
  transactionId: text("transaction_id"),
  genderPred: text("gender_pred"),
  ageBucket: text("age_bucket"),
  groupId: text("group_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => ({
  storeIdIdx: index("sessions_store_id_idx").on(table.storeId),
  visitorIdIdx: index("sessions_visitor_id_idx").on(table.visitorId),
  sessionStartIdx: index("sessions_start_idx").on(table.sessionStart),
  storeStartIdx: index("sessions_store_start_idx").on(table.storeId, table.sessionStart),
}));

export const insertSessionSchema = createInsertSchema(sessionsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertSession = z.infer<typeof insertSessionSchema>;
export type Session = typeof sessionsTable.$inferSelect;
