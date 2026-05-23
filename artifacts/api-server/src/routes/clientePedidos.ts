import { Router } from "express";
import { db, pedidosTable, itensPedidoTable, clientesTable, parcelasTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

router.get("/clientes/:id/pedidos", async (req, res) => {
  const id = parseInt(req.params.id);
  const pedidos = await db.select().from(pedidosTable).where(eq(pedidosTable.clienteId, id)).orderBy(pedidosTable.criadoEm);
  const [cliente] = await db.select().from(clientesTable).where(eq(clientesTable.id, id));

  const enriched = await Promise.all(pedidos.map(async pedido => {
    const itens = await db.select().from(itensPedidoTable).where(eq(itensPedidoTable.pedidoId, pedido.id));
    const parcelas = await db.select().from(parcelasTable).where(eq(parcelasTable.pedidoId, pedido.id)).orderBy(parcelasTable.numeroParcela);
    const valorDeItens = itens.reduce((sum, item) => sum + item.precoUnit * item.quantidade, 0);
    const valorTotal = pedido.valorTotalManual ?? valorDeItens;
    return { ...pedido, valorTotal, itens, parcelas, cliente };
  }));

  res.json(enriched);
});

export default router;
