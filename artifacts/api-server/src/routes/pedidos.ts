import { Router } from "express";
import { db, pedidosTable, itensPedidoTable, parcelasTable, clientesTable, produtosTable } from "@workspace/db";
import { eq, and, inArray } from "drizzle-orm";

const router = Router();

async function calcularValorTotal(pedidoId: number): Promise<number> {
  const itens = await db.select().from(itensPedidoTable).where(eq(itensPedidoTable.pedidoId, pedidoId));
  return itens.reduce((sum, item) => sum + item.precoUnit * item.quantidade, 0);
}

async function atualizarStatusPedido(pedidoId: number) {
  const parcelas = await db.select().from(parcelasTable).where(eq(parcelasTable.pedidoId, pedidoId));
  if (parcelas.length === 0) return;
  const todasPagas = parcelas.every(p => p.pago);
  const algumaPaga = parcelas.some(p => p.pago);
  const novoStatus = todasPagas ? "pago" : algumaPaga ? "pago_parcialmente" : "pendente";
  await db.update(pedidosTable).set({ status: novoStatus }).where(eq(pedidosTable.id, pedidoId));
}

router.get("/pedidos", async (req, res) => {
  const { status, clienteId } = req.query;
  const allPedidos = await db.select().from(pedidosTable).orderBy(pedidosTable.criadoEm);
  const clientes = await db.select().from(clientesTable);
  const clienteMap = Object.fromEntries(clientes.map(c => [c.id, c]));

  let result = allPedidos;
  if (status) result = result.filter(p => p.status === status);
  if (clienteId) result = result.filter(p => p.clienteId === parseInt(clienteId as string));

  const enriched = await Promise.all(result.map(async pedido => {
    const itens = await db.select().from(itensPedidoTable).where(eq(itensPedidoTable.pedidoId, pedido.id));
    const valorDeItens = itens.reduce((sum, item) => sum + item.precoUnit * item.quantidade, 0);
    const valorTotal = pedido.valorTotalManual ?? valorDeItens;
    return { ...pedido, valorTotal, cliente: clienteMap[pedido.clienteId] ?? null };
  }));

  res.json(enriched);
});

router.post("/pedidos", async (req, res) => {
  const { clienteId, tipoPagamento, status, observacao, acrescimoPorcentagem, tipoAcrescimo, valorAcrescimo, valorTotalManual, itens, parcelas } = req.body;
  const temItens = itens?.length > 0;
  const temValorManual = valorTotalManual != null && valorTotalManual > 0;
  if (!clienteId || !tipoPagamento || (!temItens && !temValorManual)) {
    res.status(400).json({ error: "Campos obrigatórios: clienteId, tipoPagamento, e itens ou valorTotalManual" });
    return;
  }

  const [pedido] = await db.insert(pedidosTable).values({
    clienteId: parseInt(clienteId),
    tipoPagamento,
    status: status ?? "pendente",
    observacao,
    acrescimoPorcentagem: acrescimoPorcentagem ?? null,
    tipoAcrescimo: tipoAcrescimo ?? null,
    valorAcrescimo: valorAcrescimo ?? null,
    valorTotalManual: valorTotalManual ?? null,
  }).returning();

  if (itens?.length) {
    await db.insert(itensPedidoTable).values(
      itens.map((item: { produtoId: number; quantidade: number; precoUnit: number }) => ({
        pedidoId: pedido.id,
        produtoId: item.produtoId,
        quantidade: item.quantidade,
        precoUnit: item.precoUnit,
      }))
    );
  }

  if (parcelas?.length) {
    await db.insert(parcelasTable).values(
      parcelas.map((p: { numeroParcela: number; valor: number; vencimento: string }) => ({
        pedidoId: pedido.id,
        numeroParcela: p.numeroParcela,
        valor: p.valor,
        vencimento: new Date(p.vencimento),
      }))
    );
  }

  const valorTotal = await calcularValorTotal(pedido.id);
  const [cliente] = await db.select().from(clientesTable).where(eq(clientesTable.id, pedido.clienteId));
  res.status(201).json({ ...pedido, valorTotal, cliente });
});

router.get("/pedidos/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const [pedido] = await db.select().from(pedidosTable).where(eq(pedidosTable.id, id));
  if (!pedido) { res.status(404).json({ error: "Pedido não encontrado" }); return; }

  const [cliente] = await db.select().from(clientesTable).where(eq(clientesTable.id, pedido.clienteId));
  const itensBrutos = await db.select().from(itensPedidoTable).where(eq(itensPedidoTable.pedidoId, id));
  const parcelas = await db.select().from(parcelasTable).where(eq(parcelasTable.pedidoId, id)).orderBy(parcelasTable.numeroParcela);

  const prodIds = [...new Set(itensBrutos.map(i => i.produtoId))];
  const produtos = prodIds.length > 0 ? await db.select().from(produtosTable).where(inArray(produtosTable.id, prodIds)) : [];
  const prodMap = Object.fromEntries(produtos.map(p => [p.id, p]));

  const itens = itensBrutos.map(item => ({ ...item, produto: prodMap[item.produtoId] ?? null }));
  const valorDeItens = itens.reduce((sum, item) => sum + item.precoUnit * item.quantidade, 0);
  const valorTotal = pedido.valorTotalManual ?? valorDeItens;

  res.json({ ...pedido, valorTotal, cliente, itens, parcelas });
});

router.patch("/pedidos/:id/aprovar", async (req, res) => {
  const id = parseInt(req.params.id);
  const [pedido] = await db.update(pedidosTable).set({ status: "pendente" }).where(eq(pedidosTable.id, id)).returning();
  if (!pedido) { res.status(404).json({ error: "Pedido não encontrado" }); return; }
  const [cliente] = await db.select().from(clientesTable).where(eq(clientesTable.id, pedido.clienteId));
  const itens = await db.select().from(itensPedidoTable).where(eq(itensPedidoTable.pedidoId, id));
  const valorTotal = itens.reduce((sum, item) => sum + item.precoUnit * item.quantidade, 0);
  res.json({ ...pedido, valorTotal, cliente });
});

export { atualizarStatusPedido };
export default router;
