import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import tenantsRouter from "./tenants";
import professionalsRouter from "./professionals";
import servicesRouter from "./services";
import clientsRouter from "./clients";
import appointmentsRouter from "./appointments";
import notificationsRouter from "./notifications";
import dashboardRouter from "./dashboard";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(tenantsRouter);
router.use(professionalsRouter);
router.use(servicesRouter);
router.use(clientsRouter);
router.use(appointmentsRouter);
router.use(notificationsRouter);
router.use(dashboardRouter);

export default router;
