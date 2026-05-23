import { Router } from "express";
import { db, parcelasTable, pedidosTable, clientesTable } from "@workspace/db";
import { eq, and, lte, gte, between } from "drizzle-orm";
import { atualizarStatusPedido } from "./pedidos";

const router = Router();

async function enrichParcelas(parcelas: typeof parcelasTable.$inferSelect[]) {
  const pedidoIds = [...new Set(parcelas.map(p => p.pedidoId))];
  if (pedidoIds.length === 0) return [];

  const pedidos = await db.select().from(pedidosTable);
  const clientes = await db.select().from(clientesTable);

  const pedidoMap = Object.fromEntries(pedidos.map(p => [p.id, p]));
  const clienteMap = Object.fromEntries(clientes.map(c => [c.id, c]));

  return parcelas.map(parcela => {
    const pedido = pedidoMap[parcela.pedidoId];
    const cliente = pedido ? clienteMap[pedido.clienteId] : null;
    return { ...parcela, cliente };
  });
}

router.get("/parcelas/proximas", async (req, res) => {
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const em7Dias = new Date(hoje);
  em7Dias.setDate(em7Dias.getDate() + 7);
  em7Dias.setHours(23, 59, 59, 999);

  const parcelas = await db.select().from(parcelasTable)
    .where(and(
      eq(parcelasTable.pago, false),
      gte(parcelasTable.vencimento, hoje),
      lte(parcelasTable.vencimento, em7Dias)
    ))
    .orderBy(parcelasTable.vencimento);

  const enriched = await enrichParcelas(parcelas);
  res.json(enriched);
});

router.get("/parcelas", async (req, res) => {
  const { status, clienteId } = req.query;
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const amanha = new Date(hoje);
  amanha.setDate(amanha.getDate() + 1);
  amanha.setHours(23, 59, 59, 999);

  let todasParcelas = await db.select().from(parcelasTable).orderBy(parcelasTable.vencimento);

  if (status === "atrasadas") {
    todasParcelas = todasParcelas.filter(p => !p.pago && new Date(p.vencimento) < hoje);
  } else if (status === "hoje") {
    todasParcelas = todasParcelas.filter(p => {
      const v = new Date(p.vencimento);
      return !p.pago && v >= hoje && v <= amanha;
    });
  } else if (status === "futuras") {
    todasParcelas = todasParcelas.filter(p => !p.pago && new Date(p.vencimento) > amanha);
  } else if (status === "pagas") {
    todasParcelas = todasParcelas.filter(p => p.pago);
  }

  let enriched = await enrichParcelas(todasParcelas);

  if (clienteId) {
    const cId = parseInt(clienteId as string);
    enriched = enriched.filter(p => p.cliente?.id === cId);
  }

  res.json(enriched);
});

router.patch("/parcelas/:id/pagar", async (req, res) => {
  const id = parseInt(req.params.id);
  const [parcela] = await db.update(parcelasTable)
    .set({ pago: true, pagoEm: new Date() })
    .where(eq(parcelasTable.id, id))
    .returning();

  if (!parcela) { res.status(404).json({ error: "Parcela não encontrada" }); return; }

  await atualizarStatusPedido(parcela.pedidoId);
  res.json(parcela);
});

export default router;
