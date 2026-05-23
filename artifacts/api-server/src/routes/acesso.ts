import { Router } from "express";
import { db, clientesTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

router.post("/acesso", async (req, res) => {
  const { codigoAcesso } = req.body;
  if (!codigoAcesso) {
    res.status(400).json({ error: "Código de acesso obrigatório" });
    return;
  }
  const [cliente] = await db.select().from(clientesTable).where(eq(clientesTable.codigoAcesso, codigoAcesso));
  if (!cliente) {
    res.status(404).json({ error: "Código de acesso inválido" });
    return;
  }
  res.json(cliente);
});

export default router;
