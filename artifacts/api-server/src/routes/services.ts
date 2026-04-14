import { Router } from "express";
import { db } from "@workspace/db";
import { servicesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../middlewares/auth";
import { CreateServiceBody, UpdateServiceBody } from "@workspace/api-zod";

const router = Router();

router.get("/services", requireAuth, async (req: AuthRequest, res) => {
  const services = await db
    .select()
    .from(servicesTable)
    .where(eq(servicesTable.tenantId, req.tenantId!));

  res.json(services.map((s) => ({
    ...s,
    price: Number(s.price),
    createdAt: s.createdAt.toISOString(),
  })));
});

router.post("/services", requireAuth, async (req: AuthRequest, res) => {
  const body = CreateServiceBody.parse(req.body);
  const [service] = await db
    .insert(servicesTable)
    .values({ ...body, tenantId: req.tenantId!, price: String(body.price) })
    .returning();

  res.status(201).json({ ...service, price: Number(service.price), createdAt: service.createdAt.toISOString() });
});

router.get("/services/:id", requireAuth, async (req: AuthRequest, res) => {
  const service = await db
    .select()
    .from(servicesTable)
    .where(and(eq(servicesTable.id, req.params.id), eq(servicesTable.tenantId, req.tenantId!)))
    .limit(1);

  if (!service.length) {
    res.status(404).json({ error: "Service not found" });
    return;
  }
  res.json({ ...service[0], price: Number(service[0].price), createdAt: service[0].createdAt.toISOString() });
});

router.patch("/services/:id", requireAuth, async (req: AuthRequest, res) => {
  const body = UpdateServiceBody.parse(req.body);
  const updateData: Record<string, unknown> = { ...body };
  if (body.price !== undefined) updateData.price = String(body.price);
  const [updated] = await db
    .update(servicesTable)
    .set(updateData)
    .where(and(eq(servicesTable.id, req.params.id), eq(servicesTable.tenantId, req.tenantId!)))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Service not found" });
    return;
  }
  res.json({ ...updated, price: Number(updated.price), createdAt: updated.createdAt.toISOString() });
});

router.delete("/services/:id", requireAuth, async (req: AuthRequest, res) => {
  await db
    .delete(servicesTable)
    .where(and(eq(servicesTable.id, req.params.id), eq(servicesTable.tenantId, req.tenantId!)));
  res.status(204).send();
});

export default router;
