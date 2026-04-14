import { Router } from "express";
import { db } from "@workspace/db";
import { slotReservationsTable, servicesTable } from "@workspace/db";
import { eq, and, lt, gte } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../middlewares/auth";
import { CreateSlotReservationBody } from "@workspace/api-zod";

const router = Router();

const formatReservation = (r: any) => ({
  ...r,
  expiresAt: r.expiresAt instanceof Date ? r.expiresAt.toISOString() : r.expiresAt,
  createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : r.createdAt,
});

router.post("/slot-reservations", requireAuth, async (req: AuthRequest, res) => {
  const body = CreateSlotReservationBody.parse(req.body);

  // Load service duration for overlap detection
  const [service] = await db
    .select()
    .from(servicesTable)
    .where(eq(servicesTable.id, body.serviceId))
    .limit(1);

  if (!service) {
    res.status(404).json({ error: "Service not found" });
    return;
  }

  // Check for active reservation on same slot
  const [existingReservation] = await db
    .select()
    .from(slotReservationsTable)
    .where(
      and(
        eq(slotReservationsTable.tenantId, req.tenantId!),
        eq(slotReservationsTable.professionalId, body.professionalId),
        eq(slotReservationsTable.date, body.date),
        eq(slotReservationsTable.startTime, body.startTime),
        eq(slotReservationsTable.status, "pending"),
        gte(slotReservationsTable.expiresAt, new Date())
      )
    )
    .limit(1);

  if (existingReservation) {
    res.status(409).json({ error: "Slot already reserved" });
    return;
  }

  const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes from now

  const [reservation] = await db
    .insert(slotReservationsTable)
    .values({
      ...body,
      tenantId: req.tenantId!,
      expiresAt,
    })
    .returning();

  res.status(201).json(formatReservation(reservation));
});

router.patch("/slot-reservations/:id/confirm", requireAuth, async (req: AuthRequest, res) => {
  const id = String(req.params.id);
  const [updated] = await db
    .update(slotReservationsTable)
    .set({ status: "confirmed" })
    .where(
      and(
        eq(slotReservationsTable.id, id),
        eq(slotReservationsTable.tenantId, req.tenantId!)
      )
    )
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Reservation not found" });
    return;
  }
  res.json(formatReservation(updated));
});

router.post("/slot-reservations/cleanup", requireAuth, async (req: AuthRequest, res) => {
  const deleted = await db
    .delete(slotReservationsTable)
    .where(
      and(
        eq(slotReservationsTable.tenantId, req.tenantId!),
        eq(slotReservationsTable.status, "pending"),
        lt(slotReservationsTable.expiresAt, new Date())
      )
    )
    .returning();

  res.json({ deleted: deleted.length });
});

export default router;
