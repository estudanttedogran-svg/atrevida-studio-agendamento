import { Router } from "express";
import { db } from "@workspace/db";
import { professionalsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../middlewares/auth";
import { CreateProfessionalBody, UpdateProfessionalBody } from "@workspace/api-zod";

const router = Router();

router.get("/professionals", requireAuth, async (req: AuthRequest, res) => {
  const professionals = await db
    .select()
    .from(professionalsTable)
    .where(eq(professionalsTable.tenantId, req.tenantId!));

  res.json(professionals.map((p) => ({
    ...p,
    specialties: p.specialties ?? [],
    createdAt: p.createdAt.toISOString(),
  })));
});

router.post("/professionals", requireAuth, async (req: AuthRequest, res) => {
  const body = CreateProfessionalBody.parse(req.body);
  const [professional] = await db
    .insert(professionalsTable)
    .values({ ...body, tenantId: req.tenantId!, specialties: body.specialties ?? [] })
    .returning();

  res.status(201).json({ ...professional, specialties: professional.specialties ?? [], createdAt: professional.createdAt.toISOString() });
});

router.get("/professionals/:id", requireAuth, async (req: AuthRequest, res) => {
  const professional = await db
    .select()
    .from(professionalsTable)
    .where(and(eq(professionalsTable.id, req.params.id), eq(professionalsTable.tenantId, req.tenantId!)))
    .limit(1);

  if (!professional.length) {
    res.status(404).json({ error: "Professional not found" });
    return;
  }
  res.json({ ...professional[0], specialties: professional[0].specialties ?? [], createdAt: professional[0].createdAt.toISOString() });
});

router.patch("/professionals/:id", requireAuth, async (req: AuthRequest, res) => {
  const body = UpdateProfessionalBody.parse(req.body);
  const [updated] = await db
    .update(professionalsTable)
    .set(body)
    .where(and(eq(professionalsTable.id, req.params.id), eq(professionalsTable.tenantId, req.tenantId!)))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Professional not found" });
    return;
  }
  res.json({ ...updated, specialties: updated.specialties ?? [], createdAt: updated.createdAt.toISOString() });
});

router.delete("/professionals/:id", requireAuth, async (req: AuthRequest, res) => {
  await db
    .delete(professionalsTable)
    .where(and(eq(professionalsTable.id, req.params.id), eq(professionalsTable.tenantId, req.tenantId!)));
  res.status(204).send();
});

export default router;
