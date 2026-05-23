import { Router, type IRouter } from "express";
import healthRouter from "./health";
import clientesRouter from "./clientes";
import clientePedidosRouter from "./clientePedidos";
import produtosRouter from "./produtos";
import pedidosRouter from "./pedidos";
import parcelasRouter from "./parcelas";
import dashboardRouter from "./dashboard";
import acessoRouter from "./acesso";

const router: IRouter = Router();

router.use(healthRouter);
router.use(dashboardRouter);
router.use(clientesRouter);
router.use(clientePedidosRouter);
router.use(produtosRouter);
router.use(pedidosRouter);
router.use(parcelasRouter);
router.use(acessoRouter);

export default router;
