import { pgTable, text, serial, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const vendedoresTable = pgTable("vendedores", {
  id: serial("id").primaryKey(),
  nome: text("nome").notNull(),
  email: text("email").notNull().unique(),
  criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
});

export const insertVendedorSchema = createInsertSchema(vendedoresTable).omit({ id: true, criadoEm: true });
export type InsertVendedor = z.infer<typeof insertVendedorSchema>;
export type Vendedor = typeof vendedoresTable.$inferSelect;
