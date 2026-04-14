import { Router } from "express";
import { db } from "@workspace/db";
import { professionalsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../middlewares/auth";
import { CreateProfessionalBody, UpdateProfessionalBody } from "@workspace/api-zod";
import { getAvailableSlots } from "../utils/availability";

const router = Router();

const formatProfessional = (p: any) => ({
  ...p,
  specialties: p.specialties ?? [],
  workingDays: p.workingDays ?? [],
  createdAt: p.createdAt instanceof Date ? p.createdAt.toISOString() : p.createdAt,
});

router.get("/professionals", requireAuth, async (req: AuthRequest, res) => {
  const professionals = await db
    .select()
    .from(professionalsTable)
    .where(eq(professionalsTable.tenantId, req.tenantId!));

  res.json(professionals.map(formatProfessional));
});

router.post("/professionals", requireAuth, async (req: AuthRequest, res) => {
  const body = CreateProfessionalBody.parse(req.body);
  const [professional] = await db
    .insert(professionalsTable)
    .values({
      ...body,
      tenantId: req.tenantId!,
      specialties: body.specialties ?? [],
      workingDays: body.workingDays ?? [],
      workingHoursStart: body.workingHoursStart ?? "09:00",
      workingHoursEnd: body.workingHoursEnd ?? "18:00",
      intervalMinutes: body.intervalMinutes ?? 10,
    })
    .returning();

  res.status(201).json(formatProfessional(professional));
});

router.get("/professionals/:id", requireAuth, async (req: AuthRequest, res) => {
  const id = String(req.params.id);
  const [professional] = await db
    .select()
    .from(professionalsTable)
    .where(and(eq(professionalsTable.id, id), eq(professionalsTable.tenantId, req.tenantId!)))
    .limit(1);

  if (!professional) {
    res.status(404).json({ error: "Professional not found" });
    return;
  }
  res.json(formatProfessional(professional));
});

router.patch("/professionals/:id", requireAuth, async (req: AuthRequest, res) => {
  const id = String(req.params.id);
  const body = UpdateProfessionalBody.parse(req.body);
  const [updated] = await db
    .update(professionalsTable)
    .set(body)
    .where(and(eq(professionalsTable.id, id), eq(professionalsTable.tenantId, req.tenantId!)))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Professional not found" });
    return;
  }
  res.json(formatProfessional(updated));
});

router.delete("/professionals/:id", requireAuth, async (req: AuthRequest, res) => {
  const id = String(req.params.id);
  await db
    .delete(professionalsTable)
    .where(and(eq(professionalsTable.id, id), eq(professionalsTable.tenantId, req.tenantId!)));
  res.status(204).send();
});

// GET /professionals/:id/available-slots?serviceId=&date=
router.get("/professionals/:id/available-slots", requireAuth, async (req: AuthRequest, res) => {
  const { serviceId, date } = req.query as { serviceId?: string; date?: string };

  if (!serviceId || !date) {
    res.status(400).json({ error: "serviceId and date are required" });
    return;
  }

  const slots = await getAvailableSlots(req.params.id, serviceId, date, req.tenantId!);

  res.json({
    professionalId: req.params.id,
    serviceId,
    date,
    slots,
  });
});

export default router;
