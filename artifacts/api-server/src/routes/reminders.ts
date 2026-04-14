import { Router } from "express";
import { db } from "@workspace/db";
import { remindersTable, appointmentsTable, clientsTable, professionalsTable, servicesTable } from "@workspace/db";
import { eq, and, lte } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../middlewares/auth";

const router = Router();

async function getReminderWithDetails(id: string, tenantId: string) {
  const results = await db
    .select({
      id: remindersTable.id,
      tenantId: remindersTable.tenantId,
      appointmentId: remindersTable.appointmentId,
      scheduledFor: remindersTable.scheduledFor,
      sent: remindersTable.sent,
      createdAt: remindersTable.createdAt,
      clientName: clientsTable.name,
      clientPhone: clientsTable.phone,
      serviceName: servicesTable.name,
      professionalName: professionalsTable.name,
      scheduledAt: appointmentsTable.scheduledAt,
      price: appointmentsTable.price,
    })
    .from(remindersTable)
    .leftJoin(appointmentsTable, eq(remindersTable.appointmentId, appointmentsTable.id))
    .leftJoin(clientsTable, eq(appointmentsTable.clientId, clientsTable.id))
    .leftJoin(servicesTable, eq(appointmentsTable.serviceId, servicesTable.id))
    .leftJoin(professionalsTable, eq(appointmentsTable.professionalId, professionalsTable.id))
    .where(and(eq(remindersTable.id, id), eq(remindersTable.tenantId, tenantId)))
    .limit(1);

  return results[0];
}

function formatReminder(r: Awaited<ReturnType<typeof getReminderWithDetails>>) {
  if (!r) return null;
  return {
    ...r,
    scheduledFor: r.scheduledFor.toISOString(),
    createdAt: r.createdAt.toISOString(),
    scheduledAt: r.scheduledAt?.toISOString() ?? "",
    price: Number(r.price ?? 0),
    clientName: r.clientName ?? "",
    serviceName: r.serviceName ?? "",
    professionalName: r.professionalName ?? "",
  };
}

// GET /reminders — list due reminders (scheduledFor <= now, sent = false)
router.get("/reminders", requireAuth, async (req: AuthRequest, res) => {
  const results = await db
    .select({
      id: remindersTable.id,
      tenantId: remindersTable.tenantId,
      appointmentId: remindersTable.appointmentId,
      scheduledFor: remindersTable.scheduledFor,
      sent: remindersTable.sent,
      createdAt: remindersTable.createdAt,
      clientName: clientsTable.name,
      clientPhone: clientsTable.phone,
      serviceName: servicesTable.name,
      professionalName: professionalsTable.name,
      scheduledAt: appointmentsTable.scheduledAt,
      price: appointmentsTable.price,
    })
    .from(remindersTable)
    .leftJoin(appointmentsTable, eq(remindersTable.appointmentId, appointmentsTable.id))
    .leftJoin(clientsTable, eq(appointmentsTable.clientId, clientsTable.id))
    .leftJoin(servicesTable, eq(appointmentsTable.serviceId, servicesTable.id))
    .leftJoin(professionalsTable, eq(appointmentsTable.professionalId, professionalsTable.id))
    .where(
      and(
        eq(remindersTable.tenantId, req.tenantId!),
        eq(remindersTable.sent, false),
        lte(remindersTable.scheduledFor, new Date())
      )
    );

  res.json(results.map(r => ({
    ...r,
    scheduledFor: r.scheduledFor.toISOString(),
    createdAt: r.createdAt.toISOString(),
    scheduledAt: r.scheduledAt?.toISOString() ?? "",
    price: Number(r.price ?? 0),
    clientName: r.clientName ?? "",
    serviceName: r.serviceName ?? "",
    professionalName: r.professionalName ?? "",
  })));
});

// PATCH /reminders/:id/sent — mark reminder as sent
router.patch("/reminders/:id/sent", requireAuth, async (req: AuthRequest, res) => {
  const id = String(req.params.id);
  await db
    .update(remindersTable)
    .set({ sent: true })
    .where(and(eq(remindersTable.id, id), eq(remindersTable.tenantId, req.tenantId!)));

  const updated = await getReminderWithDetails(id, req.tenantId!);
  if (!updated) {
    res.status(404).json({ error: "Reminder not found" });
    return;
  }
  res.json(formatReminder(updated));
});

export default router;
