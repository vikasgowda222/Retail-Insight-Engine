import { pgTable, text, real, boolean, timestamp, integer, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const storesTable = pgTable("stores", {
  storeId: text("store_id").primaryKey(),
  name: text("name").notNull(),
  city: text("city"),
  address: text("address"),
  status: text("status").notNull().default("active"),
  openHour: integer("open_hour").default(10),
  closeHour: integer("close_hour").default(22),
  layoutData: jsonb("layout_data"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertStoreSchema = createInsertSchema(storesTable).omit({ createdAt: true, updatedAt: true });
export type InsertStore = z.infer<typeof insertStoreSchema>;
export type Store = typeof storesTable.$inferSelect;
