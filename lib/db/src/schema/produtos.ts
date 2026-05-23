import { pgTable, text, serial, boolean, doublePrecision } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const produtosTable = pgTable("produtos", {
  id: serial("id").primaryKey(),
  nome: text("nome").notNull(),
  preco: doublePrecision("preco").notNull(),
  categoria: text("categoria").notNull(),
  descricao: text("descricao"),
  ativo: boolean("ativo").notNull().default(true),
});

export const insertProdutoSchema = createInsertSchema(produtosTable).omit({ id: true });
export type InsertProduto = z.infer<typeof insertProdutoSchema>;
export type Produto = typeof produtosTable.$inferSelect;
