import { Router } from "express";
import { db, clientesTable, pedidosTable, parcelasTable, itensPedidoTable } from "@workspace/db";
import { eq, and, lte, gte } from "drizzle-orm";

const router = Router();

router.get("/dashboard", async (req, res) => {
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);

  const clientes = await db.select().from(clientesTable);
  const totalClientes = clientes.length;

  const clienteMap = Object.fromEntries(clientes.map(c => [c.id, c]));

  const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
  const fimMes = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0);
  fimMes.setHours(23, 59, 59, 999);

  const pedidosMes = await db.select().from(pedidosTable)
    .where(and(
      gte(pedidosTable.criadoEm, inicioMes),
      lte(pedidosTable.criadoEm, fimMes)
    ));

  let vendasMes = 0;
  for (const pedido of pedidosMes) {
    const itens = await db.select().from(itensPedidoTable).where(eq(itensPedidoTable.pedidoId, pedido.id));
    vendasMes += itens.reduce((sum, item) => sum + item.precoUnit * item.quantidade, 0);
  }

  const parcelasNaoPagas = await db.select().from(parcelasTable).where(eq(parcelasTable.pago, false));
  const totalAReceber = parcelasNaoPagas.reduce((sum, p) => sum + p.valor, 0);
  const cobrancasAtrasadas = parcelasNaoPagas.filter(p => new Date(p.vencimento) < hoje).length;

  const em7Dias = new Date(hoje);
  em7Dias.setDate(em7Dias.getDate() + 7);
  em7Dias.setHours(23, 59, 59, 999);

  const proximasParcelasRaw = await db.select().from(parcelasTable)
    .where(and(
      eq(parcelasTable.pago, false),
      gte(parcelasTable.vencimento, hoje),
      lte(parcelasTable.vencimento, em7Dias)
    ))
    .orderBy(parcelasTable.vencimento);

  const pedidos = await db.select().from(pedidosTable);
  const pedidoMap = Object.fromEntries(pedidos.map(p => [p.id, p]));

  const proximasParcelas = proximasParcelasRaw.map(parcela => {
    const pedido = pedidoMap[parcela.pedidoId];
    const cliente = pedido ? clienteMap[pedido.clienteId] : null;
    return { ...parcela, cliente };
  });

  res.json({ totalClientes, vendasMes, totalAReceber, cobrancasAtrasadas, proximasParcelas });
});

export default router;
