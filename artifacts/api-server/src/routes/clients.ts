import { Router } from "express";
import { db } from "@workspace/db";
import {
  clientsTable,
  appointmentsTable,
  professionalsTable,
  servicesTable,
} from "@workspace/db";
import { eq, and, or, ilike, desc } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../middlewares/auth";
import { CreateClientBody, UpdateClientBody, ListClientsQueryParams } from "@workspace/api-zod";

const router = Router();

function formatClient(c: typeof clientsTable.$inferSelect) {
  return {
    ...c,
    lastVisitAt: c.lastVisitAt ? c.lastVisitAt.toISOString() : null,
    createdAt: c.createdAt.toISOString(),
  };
}

router.get("/clients", requireAuth, async (req: AuthRequest, res) => {
  const params = ListClientsQueryParams.parse(req.query);
  const tenantCondition = eq(clientsTable.tenantId, req.tenantId!);

  const clients = params.search
    ? await db
        .select()
        .from(clientsTable)
        .where(
          and(
            tenantCondition,
            or(
              ilike(clientsTable.name, `%${params.search}%`),
              ilike(clientsTable.phone, `%${params.search}%`)
            )
          )
        )
        .orderBy(clientsTable.name)
    : await db.select().from(clientsTable).where(tenantCondition).orderBy(clientsTable.name);

  res.json(clients.map(formatClient));
});

router.post("/clients", requireAuth, async (req: AuthRequest, res) => {
  const body = CreateClientBody.parse(req.body);
  const [client] = await db
    .insert(clientsTable)
    .values({ ...body, tenantId: req.tenantId! })
    .returning();

  res.status(201).json(formatClient(client));
});

router.get("/clients/:id", requireAuth, async (req: AuthRequest, res) => {
  const id = String(req.params.id);
  const [client] = await db
    .select()
    .from(clientsTable)
    .where(and(eq(clientsTable.id, id), eq(clientsTable.tenantId, req.tenantId!)))
    .limit(1);

  if (!client) {
    res.status(404).json({ error: "Client not found" });
    return;
  }
  res.json(formatClient(client));
});

// GET /clients/:id/appointments — full appointment history for a client
router.get("/clients/:id/appointments", requireAuth, async (req: AuthRequest, res) => {
  const id = String(req.params.id);

  const [client] = await db
    .select()
    .from(clientsTable)
    .where(and(eq(clientsTable.id, id), eq(clientsTable.tenantId, req.tenantId!)))
    .limit(1);

  if (!client) {
    res.status(404).json({ error: "Client not found" });
    return;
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
    .where(
      and(
        eq(appointmentsTable.clientId, id),
        eq(appointmentsTable.tenantId, req.tenantId!)
      )
    )
    .orderBy(desc(appointmentsTable.scheduledAt));

  const formatted = appointments.map(a => ({
    ...a,
    price: Number(a.price),
    scheduledAt: a.scheduledAt.toISOString(),
    createdAt: a.createdAt.toISOString(),
    clientName: a.clientName ?? "",
    professionalName: a.professionalName ?? "",
    serviceName: a.serviceName ?? "",
    professionalSpecialties: a.professionalSpecialties ?? [],
  }));

  // Calculate summary stats
  const completedOrConfirmed = formatted.filter(a => ["completed", "confirmed"].includes(a.status));
  const totalSpent = completedOrConfirmed.reduce((sum, a) => sum + a.price, 0);

  const serviceCounts: Record<string, number> = {};
  completedOrConfirmed.forEach(a => {
    if (a.serviceName) {
      serviceCounts[a.serviceName] = (serviceCounts[a.serviceName] ?? 0) + 1;
    }
  });
  const mostFrequentService = Object.entries(serviceCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const lastVisitAt = completedOrConfirmed[0]?.scheduledAt ?? null;

  res.json({
    client: formatClient(client),
    appointments: formatted,
    totalAppointments: formatted.length,
    totalSpent,
    mostFrequentService,
    lastVisitAt,
  });
});

router.patch("/clients/:id", requireAuth, async (req: AuthRequest, res) => {
  const id = String(req.params.id);
  const body = UpdateClientBody.parse(req.body);
  const [updated] = await db
    .update(clientsTable)
    .set(body)
    .where(and(eq(clientsTable.id, id), eq(clientsTable.tenantId, req.tenantId!)))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Client not found" });
    return;
  }
  res.json(formatClient(updated));
});

router.delete("/clients/:id", requireAuth, async (req: AuthRequest, res) => {
  const id = String(req.params.id);
  await db
    .delete(clientsTable)
    .where(and(eq(clientsTable.id, id), eq(clientsTable.tenantId, req.tenantId!)));
  res.status(204).send();
});

export default router;
