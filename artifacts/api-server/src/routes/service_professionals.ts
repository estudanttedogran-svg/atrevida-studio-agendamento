import { Router } from "express";
import { db } from "@workspace/db";
import { serviceProfessionalsTable, professionalsTable, servicesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../middlewares/auth";
import { CreateServiceProfessionalBody } from "@workspace/api-zod";

const router = Router();

router.get("/service-professionals", requireAuth, async (req: AuthRequest, res) => {
  const { serviceId, professionalId } = req.query as { serviceId?: string; professionalId?: string };

  const conditions = [eq(serviceProfessionalsTable.tenantId, req.tenantId!)];
  if (serviceId) conditions.push(eq(serviceProfessionalsTable.serviceId, serviceId));
  if (professionalId) conditions.push(eq(serviceProfessionalsTable.professionalId, professionalId));

  const rows = await db
    .select({
      id: serviceProfessionalsTable.id,
      tenantId: serviceProfessionalsTable.tenantId,
      serviceId: serviceProfessionalsTable.serviceId,
      professionalId: serviceProfessionalsTable.professionalId,
      serviceName: servicesTable.name,
      professionalName: professionalsTable.name,
    })
    .from(serviceProfessionalsTable)
    .leftJoin(servicesTable, eq(serviceProfessionalsTable.serviceId, servicesTable.id))
    .leftJoin(professionalsTable, eq(serviceProfessionalsTable.professionalId, professionalsTable.id))
    .where(and(...conditions));

  res.json(rows);
});

router.post("/service-professionals", requireAuth, async (req: AuthRequest, res) => {
  const body = CreateServiceProfessionalBody.parse(req.body);

  // Check for existing relationship
  const [existing] = await db
    .select()
    .from(serviceProfessionalsTable)
    .where(
      and(
        eq(serviceProfessionalsTable.tenantId, req.tenantId!),
        eq(serviceProfessionalsTable.serviceId, body.serviceId),
        eq(serviceProfessionalsTable.professionalId, body.professionalId)
      )
    )
    .limit(1);

  if (existing) {
    res.status(409).json({ error: "Relationship already exists" });
    return;
  }

  const [row] = await db
    .insert(serviceProfessionalsTable)
    .values({ ...body, tenantId: req.tenantId! })
    .returning();

  // Fetch with names
  const [withNames] = await db
    .select({
      id: serviceProfessionalsTable.id,
      tenantId: serviceProfessionalsTable.tenantId,
      serviceId: serviceProfessionalsTable.serviceId,
      professionalId: serviceProfessionalsTable.professionalId,
      serviceName: servicesTable.name,
      professionalName: professionalsTable.name,
    })
    .from(serviceProfessionalsTable)
    .leftJoin(servicesTable, eq(serviceProfessionalsTable.serviceId, servicesTable.id))
    .leftJoin(professionalsTable, eq(serviceProfessionalsTable.professionalId, professionalsTable.id))
    .where(eq(serviceProfessionalsTable.id, row.id))
    .limit(1);

  res.status(201).json(withNames);
});

router.delete("/service-professionals/:id", requireAuth, async (req: AuthRequest, res) => {
  const id = String(req.params.id);
  await db
    .delete(serviceProfessionalsTable)
    .where(
      and(
        eq(serviceProfessionalsTable.id, id),
        eq(serviceProfessionalsTable.tenantId, req.tenantId!)
      )
    );
  res.status(204).send();
});

export default router;
