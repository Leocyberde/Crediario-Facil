import { Router } from "express";
import { db, produtosTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

router.get("/produtos", async (req, res) => {
  const produtos = await db.select().from(produtosTable).orderBy(produtosTable.nome);
  res.json(produtos);
});

router.post("/produtos", async (req, res) => {
  const { nome, preco, categoria, descricao, ativo } = req.body;
  if (!nome || preco === undefined || !categoria) {
    res.status(400).json({ error: "Campos obrigatórios: nome, preco, categoria" });
    return;
  }
  const [produto] = await db.insert(produtosTable).values({ nome, preco: Number(preco), categoria, descricao, ativo: ativo !== false }).returning();
  res.status(201).json(produto);
});

router.get("/produtos/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const [produto] = await db.select().from(produtosTable).where(eq(produtosTable.id, id));
  if (!produto) { res.status(404).json({ error: "Produto não encontrado" }); return; }
  res.json(produto);
});

router.put("/produtos/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const { nome, preco, categoria, descricao, ativo } = req.body;
  const [produto] = await db.update(produtosTable).set({ nome, preco: preco !== undefined ? Number(preco) : undefined, categoria, descricao, ativo }).where(eq(produtosTable.id, id)).returning();
  if (!produto) { res.status(404).json({ error: "Produto não encontrado" }); return; }
  res.json(produto);
});

router.delete("/produtos/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  await db.delete(produtosTable).where(eq(produtosTable.id, id));
  res.status(204).send();
});

export default router;
