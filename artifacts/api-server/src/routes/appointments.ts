import { Router } from "express";
import { db } from "@workspace/db";
import { appointmentsTable, clientsTable, professionalsTable, servicesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../middlewares/auth";
import { CreateAppointmentBody, UpdateAppointmentBody, ListAppointmentsQueryParams } from "@workspace/api-zod";

const router = Router();

async function getAppointmentWithDetails(id: string, tenantId: string) {
  const result = await db
    .select({
      id: appointmentsTable.id,
      tenantId: appointmentsTable.tenantId,
      clientId: appointmentsTable.clientId,
      professionalId: appointmentsTable.professionalId,
      serviceId: appointmentsTable.serviceId,
      scheduledAt: appointmentsTable.scheduledAt,
      durationMinutes: appointmentsTable.durationMinutes,
      status: appointmentsTable.status,
      notes: appointmentsTable.notes,
      price: appointmentsTable.price,
      createdAt: appointmentsTable.createdAt,
      clientName: clientsTable.name,
      professionalName: professionalsTable.name,
      serviceName: servicesTable.name,
    })
    .from(appointmentsTable)
    .leftJoin(clientsTable, eq(appointmentsTable.clientId, clientsTable.id))
    .leftJoin(professionalsTable, eq(appointmentsTable.professionalId, professionalsTable.id))
    .leftJoin(servicesTable, eq(appointmentsTable.serviceId, servicesTable.id))
    .where(and(eq(appointmentsTable.id, id), eq(appointmentsTable.tenantId, tenantId)))
    .limit(1);

  return result[0];
}

function formatAppointment(a: Awaited<ReturnType<typeof getAppointmentWithDetails>>) {
  if (!a) return null;
  return {
    ...a,
    price: Number(a.price),
    scheduledAt: a.scheduledAt.toISOString(),
    createdAt: a.createdAt.toISOString(),
    clientName: a.clientName ?? "",
    professionalName: a.professionalName ?? "",
    serviceName: a.serviceName ?? "",
  };
}

router.get("/appointments", requireAuth, async (req: AuthRequest, res) => {
  const params = ListAppointmentsQueryParams.parse(req.query);

  const conditions = [eq(appointmentsTable.tenantId, req.tenantId!)];
  if (params.professionalId) conditions.push(eq(appointmentsTable.professionalId, params.professionalId));

  const appointments = await db
    .select({
      id: appointmentsTable.id,
      tenantId: appointmentsTable.tenantId,
      clientId: appointmentsTable.clientId,
      professionalId: appointmentsTable.professionalId,
      serviceId: appointmentsTable.serviceId,
      scheduledAt: appointmentsTable.scheduledAt,
      durationMinutes: appointmentsTable.durationMinutes,
      status: appointmentsTable.status,
      notes: appointmentsTable.notes,
      price: appointmentsTable.price,
      createdAt: appointmentsTable.createdAt,
      clientName: clientsTable.name,
      professionalName: professionalsTable.name,
      serviceName: servicesTable.name,
    })
    .from(appointmentsTable)
    .leftJoin(clientsTable, eq(appointmentsTable.clientId, clientsTable.id))
    .leftJoin(professionalsTable, eq(appointmentsTable.professionalId, professionalsTable.id))
    .leftJoin(servicesTable, eq(appointmentsTable.serviceId, servicesTable.id))
    .where(and(...conditions));

  res.json(appointments.map(formatAppointment));
});

router.post("/appointments", requireAuth, async (req: AuthRequest, res) => {
  const body = CreateAppointmentBody.parse(req.body);

  // Get service duration and price
  const service = await db.select().from(servicesTable).where(eq(servicesTable.id, body.serviceId)).limit(1);
  if (!service.length) {
    res.status(404).json({ error: "Service not found" });
    return;
  }

  const [appointment] = await db
    .insert(appointmentsTable)
    .values({
      ...body,
      tenantId: req.tenantId!,
      scheduledAt: new Date(body.scheduledAt),
      durationMinutes: service[0].durationMinutes,
      price: service[0].price,
    })
    .returning();

  const withDetails = await getAppointmentWithDetails(appointment.id, req.tenantId!);
  res.status(201).json(formatAppointment(withDetails));
});

router.get("/appointments/:id", requireAuth, async (req: AuthRequest, res) => {
  const withDetails = await getAppointmentWithDetails(req.params.id, req.tenantId!);
  if (!withDetails) {
    res.status(404).json({ error: "Appointment not found" });
    return;
  }
  res.json(formatAppointment(withDetails));
});

router.patch("/appointments/:id", requireAuth, async (req: AuthRequest, res) => {
  const body = UpdateAppointmentBody.parse(req.body);
  const updateData: Record<string, unknown> = { ...body };
  if (body.scheduledAt) updateData.scheduledAt = new Date(body.scheduledAt);

  await db
    .update(appointmentsTable)
    .set(updateData)
    .where(and(eq(appointmentsTable.id, req.params.id), eq(appointmentsTable.tenantId, req.tenantId!)));

  const withDetails = await getAppointmentWithDetails(req.params.id, req.tenantId!);
  if (!withDetails) {
    res.status(404).json({ error: "Appointment not found" });
    return;
  }
  res.json(formatAppointment(withDetails));
});

router.delete("/appointments/:id", requireAuth, async (req: AuthRequest, res) => {
  await db
    .delete(appointmentsTable)
    .where(and(eq(appointmentsTable.id, req.params.id), eq(appointmentsTable.tenantId, req.tenantId!)));
  res.status(204).send();
});

export default router;
