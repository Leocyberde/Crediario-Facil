import { db, vendedoresTable, clientesTable, produtosTable, pedidosTable, itensPedidoTable, parcelasTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "./lib/logger";

export async function seed() {
  logger.info("Verificando seed do banco de dados...");

  const vendedorExistente = await db.select().from(vendedoresTable).where(eq(vendedoresTable.email, "vendedor@teste.com"));
  if (vendedorExistente.length === 0) {
    await db.insert(vendedoresTable).values({ nome: "Vendedor Teste", email: "vendedor@teste.com" });
    logger.info("Vendedor padrão criado");
  }

  const clienteExistente = await db.select().from(clientesTable).where(eq(clientesTable.codigoAcesso, "0001"));
  if (clienteExistente.length === 0) {
    await db.insert(clientesTable).values({
      nome: "Cliente Teste",
      celular: "11999999999",
      endereco: "Rua Exemplo, 123",
      codigoAcesso: "0001",
    });
    logger.info("Cliente padrão criado");
  }

  const produtosExistentes = await db.select().from(produtosTable);
  if (produtosExistentes.length === 0) {
    await db.insert(produtosTable).values([
      { nome: "Camiseta Básica", preco: 35.00, categoria: "Roupas", descricao: "Camiseta de algodão", ativo: true },
      { nome: "Calça Jeans", preco: 89.90, categoria: "Roupas", descricao: "Calça jeans casual", ativo: true },
      { nome: "Tênis Esportivo", preco: 149.90, categoria: "Calçados", descricao: "Tênis para uso diário", ativo: true },
      { nome: "Chinelo", preco: 25.00, categoria: "Calçados", descricao: "Chinelo de borracha", ativo: true },
      { nome: "Bolsa Feminina", preco: 75.00, categoria: "Acessórios", descricao: "Bolsa em couro sintético", ativo: true },
    ]);
    logger.info("Produtos padrão criados");
  }

  const pedidosExistentes = await db.select().from(pedidosTable);
  if (pedidosExistentes.length === 0) {
    const [cliente] = await db.select().from(clientesTable).where(eq(clientesTable.codigoAcesso, "0001"));
    if (cliente) {
      const hoje = new Date();
      const passado30 = new Date(hoje);
      passado30.setDate(passado30.getDate() - 30);

      const [pedido1] = await db.insert(pedidosTable).values({
        clienteId: cliente.id,
        tipoPagamento: "crediario",
        status: "pago_parcialmente",
        observacao: "Pedido de exemplo com crediário",
        criadoEm: passado30,
      }).returning();

      const [prod1] = await db.select().from(produtosTable).where(eq(produtosTable.nome, "Camiseta Básica"));
      const [prod2] = await db.select().from(produtosTable).where(eq(produtosTable.nome, "Calça Jeans"));

      if (prod1 && prod2) {
        await db.insert(itensPedidoTable).values([
          { pedidoId: pedido1.id, produtoId: prod1.id, quantidade: 2, precoUnit: 35.00 },
          { pedidoId: pedido1.id, produtoId: prod2.id, quantidade: 1, precoUnit: 89.90 },
        ]);

        const venc1 = new Date(hoje);
        venc1.setDate(venc1.getDate() - 15);
        const venc2 = new Date(hoje);
        venc2.setDate(venc2.getDate() + 15);
        const venc3 = new Date(hoje);
        venc3.setDate(venc3.getDate() + 45);

        await db.insert(parcelasTable).values([
          { pedidoId: pedido1.id, numeroParcela: 1, valor: 53.30, vencimento: venc1, pago: true, pagoEm: new Date(venc1.getTime() + 24 * 60 * 60 * 1000) },
          { pedidoId: pedido1.id, numeroParcela: 2, valor: 53.30, vencimento: venc2, pago: false },
          { pedidoId: pedido1.id, numeroParcela: 3, valor: 53.30, vencimento: venc3, pago: false },
        ]);
      }

      const [pedido2] = await db.insert(pedidosTable).values({
        clienteId: cliente.id,
        tipoPagamento: "avista",
        status: "pago",
        observacao: null,
      }).returning();

      const [prod3] = await db.select().from(produtosTable).where(eq(produtosTable.nome, "Chinelo"));
      if (prod3) {
        await db.insert(itensPedidoTable).values([
          { pedidoId: pedido2.id, produtoId: prod3.id, quantidade: 1, precoUnit: 25.00 },
        ]);
        await db.insert(parcelasTable).values([
          { pedidoId: pedido2.id, numeroParcela: 1, valor: 25.00, vencimento: new Date(), pago: true, pagoEm: new Date() },
        ]);
      }

      logger.info("Pedidos e parcelas de exemplo criados");
    }
  }

  logger.info("Seed concluído");
}
