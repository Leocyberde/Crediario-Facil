import { Router } from "express";
import { db, clientesTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

router.get("/clientes", async (req, res) => {
  const clientes = await db.select().from(clientesTable).orderBy(clientesTable.nome);
  res.json(clientes);
});

router.post("/clientes", async (req, res) => {
  const { nome, celular, endereco, codigoAcesso, observacoes } = req.body;
  if (!nome || !celular || !endereco || !codigoAcesso) {
    res.status(400).json({ error: "Campos obrigatórios: nome, celular, endereco, codigoAcesso" });
    return;
  }
  const [cliente] = await db.insert(clientesTable).values({ nome, celular, endereco, codigoAcesso, observacoes }).returning();
  res.status(201).json(cliente);
});

router.get("/clientes/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const [cliente] = await db.select().from(clientesTable).where(eq(clientesTable.id, id));
  if (!cliente) { res.status(404).json({ error: "Cliente não encontrado" }); return; }
  res.json(cliente);
});

router.put("/clientes/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  const { nome, celular, endereco, codigoAcesso, observacoes } = req.body;
  const [cliente] = await db.update(clientesTable).set({ nome, celular, endereco, codigoAcesso, observacoes }).where(eq(clientesTable.id, id)).returning();
  if (!cliente) { res.status(404).json({ error: "Cliente não encontrado" }); return; }
  res.json(cliente);
});

router.delete("/clientes/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  await db.delete(clientesTable).where(eq(clientesTable.id, id));
  res.status(204).send();
});

export default router;
