import { pgTable, text, serial, integer, timestamp, doublePrecision, boolean } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { clientesTable } from "./clientes";
import { produtosTable } from "./produtos";

export const pedidosTable = pgTable("pedidos", {
  id: serial("id").primaryKey(),
  clienteId: integer("cliente_id").notNull().references(() => clientesTable.id),
  tipoPagamento: text("tipo_pagamento").notNull(),
  status: text("status").notNull().default("pendente"),
  observacao: text("observacao"),
  acrescimoPorcentagem: doublePrecision("acrescimo_porcentagem"),
  tipoAcrescimo: text("tipo_acrescimo"),
  valorAcrescimo: doublePrecision("valor_acrescimo"),
  valorTotalManual: doublePrecision("valor_total_manual"),
  criadoEm: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
});

export const itensPedidoTable = pgTable("itens_pedido", {
  id: serial("id").primaryKey(),
  pedidoId: integer("pedido_id").notNull().references(() => pedidosTable.id, { onDelete: "cascade" }),
  produtoId: integer("produto_id").notNull().references(() => produtosTable.id),
  quantidade: integer("quantidade").notNull(),
  precoUnit: doublePrecision("preco_unit").notNull(),
});

export const parcelasTable = pgTable("parcelas", {
  id: serial("id").primaryKey(),
  pedidoId: integer("pedido_id").notNull().references(() => pedidosTable.id, { onDelete: "cascade" }),
  numeroParcela: integer("numero_parcela").notNull(),
  valor: doublePrecision("valor").notNull(),
  vencimento: timestamp("vencimento", { withTimezone: true }).notNull(),
  pago: boolean("pago").notNull().default(false),
  pagoEm: timestamp("pago_em", { withTimezone: true }),
});

export const pedidosRelations = relations(pedidosTable, ({ one, many }) => ({
  cliente: one(clientesTable, { fields: [pedidosTable.clienteId], references: [clientesTable.id] }),
  itens: many(itensPedidoTable),
  parcelas: many(parcelasTable),
}));

export const itensPedidoRelations = relations(itensPedidoTable, ({ one }) => ({
  pedido: one(pedidosTable, { fields: [itensPedidoTable.pedidoId], references: [pedidosTable.id] }),
  produto: one(produtosTable, { fields: [itensPedidoTable.produtoId], references: [produtosTable.id] }),
}));

export const parcelasRelations = relations(parcelasTable, ({ one }) => ({
  pedido: one(pedidosTable, { fields: [parcelasTable.pedidoId], references: [pedidosTable.id] }),
}));

export type Pedido = typeof pedidosTable.$inferSelect;
export type ItemPedido = typeof itensPedidoTable.$inferSelect;
export type Parcela = typeof parcelasTable.$inferSelect;
