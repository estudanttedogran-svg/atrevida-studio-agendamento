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
import serviceProfessionalsRouter from "./service_professionals";
import slotReservationsRouter from "./slot_reservations";
import remindersRouter from "./reminders";
import publicRouter from "./public";
import tenantSettingsRouter from "./tenant_settings";

const router: IRouter = Router();

router.use(publicRouter);
router.use(healthRouter);
router.use(authRouter);
router.use(tenantsRouter);
router.use(professionalsRouter);
router.use(servicesRouter);
router.use(clientsRouter);
router.use(appointmentsRouter);
router.use(notificationsRouter);
router.use(dashboardRouter);
router.use(serviceProfessionalsRouter);
router.use(slotReservationsRouter);
router.use(remindersRouter);
router.use(tenantSettingsRouter);

export default router;
