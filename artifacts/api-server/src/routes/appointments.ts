import { Router } from "express";
import { db } from "@workspace/db";
import {
  appointmentsTable,
  clientsTable,
  professionalsTable,
  servicesTable,
  remindersTable,
} from "@workspace/db";
import { eq, and, gte, lte, asc, desc } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../middlewares/auth";
import { CreateAppointmentBody, UpdateAppointmentBody, ListAppointmentsQueryParams } from "@workspace/api-zod";

const router = Router();

// Extended params with date range support
function parseListParams(query: Record<string, string | string[] | undefined>) {
  const base = ListAppointmentsQueryParams.parse(query);
  return {
    ...base,
    dateFrom: typeof query.dateFrom === "string" ? query.dateFrom : undefined,
    dateTo: typeof query.dateTo === "string" ? query.dateTo : undefined,
    status: typeof query.status === "string" ? query.status : undefined,
  };
}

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
      clientPhone: clientsTable.phone,
      clientEmail: clientsTable.email,
      professionalName: professionalsTable.name,
      professionalSpecialties: professionalsTable.specialties,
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
    professionalSpecialties: a.professionalSpecialties ?? [],
  };
}

// Create a 12-hour reminder for a confirmed appointment
async function createReminderForAppointment(appointmentId: string, scheduledAt: Date, tenantId: string) {
  const reminderTime = new Date(scheduledAt.getTime() - 12 * 60 * 60 * 1000);
  if (reminderTime > new Date()) {
    await db.insert(remindersTable).values({
      tenantId,
      appointmentId,
      scheduledFor: reminderTime,
      sent: false,
    });
  }
}

router.get("/appointments", requireAuth, async (req: AuthRequest, res) => {
  const params = parseListParams(req.query as Record<string, string | string[] | undefined>);

  const conditions: ReturnType<typeof eq>[] = [eq(appointmentsTable.tenantId, req.tenantId!)];

  if (params.professionalId) {
    conditions.push(eq(appointmentsTable.professionalId, params.professionalId));
  }

  if (params.status) {
    const validStatus = ["pending", "confirmed", "completed", "cancelled", "refused"] as const;
    type AppointmentStatus = typeof validStatus[number];
    if (validStatus.includes(params.status as AppointmentStatus)) {
      conditions.push(eq(appointmentsTable.status, params.status as AppointmentStatus));
    }
  }

  // Single date filter
  if (params.date) {
    const dayStart = new Date(params.date + "T00:00:00.000Z");
    const dayEnd = new Date(params.date + "T23:59:59.999Z");
    conditions.push(gte(appointmentsTable.scheduledAt, dayStart));
    conditions.push(lte(appointmentsTable.scheduledAt, dayEnd));
  } else {
    // Date range filter
    if (params.dateFrom) {
      conditions.push(gte(appointmentsTable.scheduledAt, new Date(params.dateFrom + "T00:00:00.000Z")));
    }
    if (params.dateTo) {
      conditions.push(lte(appointmentsTable.scheduledAt, new Date(params.dateTo + "T23:59:59.999Z")));
    }
  }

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
      clientPhone: clientsTable.phone,
      clientEmail: clientsTable.email,
      professionalName: professionalsTable.name,
      professionalSpecialties: professionalsTable.specialties,
      serviceName: servicesTable.name,
    })
    .from(appointmentsTable)
    .leftJoin(clientsTable, eq(appointmentsTable.clientId, clientsTable.id))
    .leftJoin(professionalsTable, eq(appointmentsTable.professionalId, professionalsTable.id))
    .leftJoin(servicesTable, eq(appointmentsTable.serviceId, servicesTable.id))
    .where(and(...conditions))
    .orderBy(
      params.status === "pending"
        ? asc(appointmentsTable.createdAt)
        : asc(appointmentsTable.scheduledAt)
    );

  res.json(appointments.map(formatAppointment));
});

router.post("/appointments", requireAuth, async (req: AuthRequest, res) => {
  const body = CreateAppointmentBody.parse(req.body);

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
  const id = String(req.params.id);
  const withDetails = await getAppointmentWithDetails(id, req.tenantId!);
  if (!withDetails) {
    res.status(404).json({ error: "Appointment not found" });
    return;
  }
  res.json(formatAppointment(withDetails));
});

router.patch("/appointments/:id", requireAuth, async (req: AuthRequest, res) => {
  const id = String(req.params.id);
  const body = UpdateAppointmentBody.parse(req.body);

  const updateData: Record<string, unknown> = { ...body };
  if (body.scheduledAt) updateData.scheduledAt = new Date(body.scheduledAt);

  // Fetch previous status to detect confirm transition
  const [current] = await db
    .select({ status: appointmentsTable.status, scheduledAt: appointmentsTable.scheduledAt })
    .from(appointmentsTable)
    .where(and(eq(appointmentsTable.id, id), eq(appointmentsTable.tenantId, req.tenantId!)))
    .limit(1);

  await db
    .update(appointmentsTable)
    .set(updateData)
    .where(and(eq(appointmentsTable.id, id), eq(appointmentsTable.tenantId, req.tenantId!)));

  // If transitioning to confirmed, create a 12-hour reminder and release slot reservation
  if (body.status === "confirmed" && current?.status !== "confirmed") {
    const scheduledAt = body.scheduledAt ? new Date(body.scheduledAt) : current?.scheduledAt;
    if (scheduledAt) {
      await createReminderForAppointment(id, scheduledAt, req.tenantId!);
    }
  }

  const withDetails = await getAppointmentWithDetails(id, req.tenantId!);
  if (!withDetails) {
    res.status(404).json({ error: "Appointment not found" });
    return;
  }
  res.json(formatAppointment(withDetails));
});

router.delete("/appointments/:id", requireAuth, async (req: AuthRequest, res) => {
  const id = String(req.params.id);
  await db
    .delete(appointmentsTable)
    .where(and(eq(appointmentsTable.id, id), eq(appointmentsTable.tenantId, req.tenantId!)));
  res.status(204).send();
});

export default router;
