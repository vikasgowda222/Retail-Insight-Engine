import { pgTable, text, real, timestamp, integer, serial, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const transactionsTable = pgTable("transactions", {
  id: serial("id").primaryKey(),
  orderId: text("order_id"),
  transactionId: text("transaction_id"),
  storeId: text("store_id").notNull(),
  productId: text("product_id"),
  brandName: text("brand_name"),
  totalAmount: real("total_amount").notNull().default(0),
  transactionAt: timestamp("transaction_at").notNull(),
  correlatedVisitorId: text("correlated_visitor_id"),
  correlationConfidence: real("correlation_confidence"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  storeIdIdx: index("transactions_store_id_idx").on(table.storeId),
  transactionAtIdx: index("transactions_at_idx").on(table.transactionAt),
  storeAtIdx: index("transactions_store_at_idx").on(table.storeId, table.transactionAt),
}));

export const insertTransactionSchema = createInsertSchema(transactionsTable).omit({ id: true, createdAt: true });
export type InsertTransaction = z.infer<typeof insertTransactionSchema>;
export type Transaction = typeof transactionsTable.$inferSelect;
