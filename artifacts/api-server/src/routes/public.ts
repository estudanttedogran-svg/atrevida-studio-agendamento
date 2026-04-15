import { Router } from "express";
import { db } from "@workspace/db";
import {
  tenantsTable,
  servicesTable,
  professionalsTable,
  serviceProfessionalsTable,
  clientsTable,
  appointmentsTable,
  notificationsTable,
  tenantSettingsTable,
} from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { getAvailableSlots } from "../utils/availability";

const router = Router();

// Helper: find tenant by slug
async function getTenantBySlug(slug: string) {
  const [tenant] = await db
    .select()
    .from(tenantsTable)
    .where(eq(tenantsTable.slug, slug))
    .limit(1);
  return tenant ?? null;
}

// GET /api/public/booking/:slug
// Returns tenant info + active services + active professionals
router.get("/public/booking/:slug", async (req, res) => {
  const tenant = await getTenantBySlug(req.params.slug);
  if (!tenant) {
    res.status(404).json({ error: "Tenant not found" });
    return;
  }

  const services = await db
    .select()
    .from(servicesTable)
    .where(and(eq(servicesTable.tenantId, tenant.id), eq(servicesTable.active, true)));

  const professionals = await db
    .select()
    .from(professionalsTable)
    .where(and(eq(professionalsTable.tenantId, tenant.id), eq(professionalsTable.active, true)));

  // Get or create tenant settings for booking constraints
  let [settings] = await db
    .select()
    .from(tenantSettingsTable)
    .where(eq(tenantSettingsTable.tenantId, tenant.id))
    .limit(1);
  if (!settings) {
    [settings] = await db
      .insert(tenantSettingsTable)
      .values({ tenantId: tenant.id })
      .returning();
  }

  res.json({
    tenant: {
      id: tenant.id,
      name: tenant.name,
      slug: tenant.slug,
      active: tenant.active,
      maxBookingDaysAhead: settings.maxBookingDaysAhead,
      timezone: settings.timezone ?? "UTC-3",
    },
    services: services.map((s) => ({
      ...s,
      price: s.price ? String(s.price) : "0",
      createdAt: s.createdAt instanceof Date ? s.createdAt.toISOString() : s.createdAt,
    })),
    professionals: professionals.map((p) => ({
      ...p,
      specialties: p.specialties ?? [],
      workingDays: p.workingDays ?? [],
      createdAt: p.createdAt instanceof Date ? p.createdAt.toISOString() : p.createdAt,
    })),
  });
});

// GET /api/public/booking/:slug/slots?serviceId=&date=
// Returns merged available slots across all professionals for the service on the date
router.get("/public/booking/:slug/slots", async (req, res) => {
  const tenant = await getTenantBySlug(req.params.slug);
  if (!tenant) {
    res.status(404).json({ error: "Tenant not found" });
    return;
  }
  if (!tenant.active) {
    res.status(403).json({ error: "Tenant inactive" });
    return;
  }

  const { serviceId, date, professionalId } = req.query as {
    serviceId?: string;
    date?: string;
    professionalId?: string;
  };
  if (!serviceId || !date) {
    res.status(400).json({ error: "serviceId and date are required" });
    return;
  }

  // Get professionals linked to the service (optionally filter by professionalId)
  const links = await db
    .select({ professionalId: serviceProfessionalsTable.professionalId })
    .from(serviceProfessionalsTable)
    .where(
      and(
        eq(serviceProfessionalsTable.tenantId, tenant.id),
        eq(serviceProfessionalsTable.serviceId, serviceId),
        professionalId
          ? eq(serviceProfessionalsTable.professionalId, professionalId)
          : undefined
      )
    );

  const professionalIds = links.map((l) => l.professionalId);

  // Get slots for each professional and merge unique slots
  const slotSet = new Set<string>();
  await Promise.all(
    professionalIds.map(async (profId) => {
      const slots = await getAvailableSlots(profId, serviceId, date, tenant.id);
      slots.forEach((s) => slotSet.add(s));
    })
  );

  const slots = Array.from(slotSet).sort();
  res.json({ date, serviceId, slots });
});

// GET /api/public/booking/:slug/professionals?serviceId=&date=&time=
// Returns professionals available for service + date + time
router.get("/public/booking/:slug/professionals", async (req, res) => {
  const tenant = await getTenantBySlug(req.params.slug);
  if (!tenant) {
    res.status(404).json({ error: "Tenant not found" });
    return;
  }
  if (!tenant.active) {
    res.status(403).json({ error: "Tenant inactive" });
    return;
  }

  const { serviceId, date, time } = req.query as {
    serviceId?: string;
    date?: string;
    time?: string;
  };

  if (!serviceId || !date || !time) {
    res.status(400).json({ error: "serviceId, date and time are required" });
    return;
  }

  // Get professionals linked to the service
  const links = await db
    .select({ professionalId: serviceProfessionalsTable.professionalId })
    .from(serviceProfessionalsTable)
    .where(
      and(
        eq(serviceProfessionalsTable.tenantId, tenant.id),
        eq(serviceProfessionalsTable.serviceId, serviceId)
      )
    );

  const professionalIds = links.map((l) => l.professionalId);

  if (professionalIds.length === 0) {
    res.json([]);
    return;
  }

  // Filter professionals that have the specific time slot available
  const available: typeof professionalsTable.$inferSelect[] = [];

  await Promise.all(
    professionalIds.map(async (profId) => {
      const slots = await getAvailableSlots(profId, serviceId, date, tenant.id);
      if (slots.includes(time)) {
        const [prof] = await db
          .select()
          .from(professionalsTable)
          .where(
            and(
              eq(professionalsTable.id, profId),
              eq(professionalsTable.tenantId, tenant.id),
              eq(professionalsTable.active, true)
            )
          )
          .limit(1);
        if (prof) available.push(prof);
      }
    })
  );

  res.json(
    available.map((p) => ({
      ...p,
      specialties: p.specialties ?? [],
      workingDays: p.workingDays ?? [],
      createdAt: p.createdAt instanceof Date ? p.createdAt.toISOString() : p.createdAt,
    }))
  );
});

// POST /api/public/booking/:slug/appointments
// Creates a client (upsert by phone) and an appointment + notification
router.post("/public/booking/:slug/appointments", async (req, res) => {
  const tenant = await getTenantBySlug(req.params.slug);
  if (!tenant) {
    res.status(404).json({ error: "Tenant not found" });
    return;
  }
  if (!tenant.active) {
    res.status(403).json({ error: "Agendamento indisponível." });
    return;
  }

  const { clientName, clientPhone, clientEmail, serviceId, professionalId, scheduledAt, notes } =
    req.body as {
      clientName: string;
      clientPhone: string;
      clientEmail?: string;
      serviceId: string;
      professionalId: string;
      scheduledAt: string;
      notes?: string;
    };

  if (!clientName || !clientPhone || !serviceId || !professionalId || !scheduledAt) {
    res.status(400).json({ error: "Missing required fields" });
    return;
  }

  // Upsert client by phone
  const [existingClient] = await db
    .select()
    .from(clientsTable)
    .where(
      and(eq(clientsTable.tenantId, tenant.id), eq(clientsTable.phone, clientPhone))
    )
    .limit(1);

  let client = existingClient;

  if (!client) {
    const [newClient] = await db
      .insert(clientsTable)
      .values({
        tenantId: tenant.id,
        name: clientName,
        phone: clientPhone,
        email: clientEmail ?? null,
      })
      .returning();
    client = newClient;
  } else {
    // Update name/email in case they changed
    const [updated] = await db
      .update(clientsTable)
      .set({ name: clientName, email: clientEmail ?? client.email })
      .where(eq(clientsTable.id, client.id))
      .returning();
    client = updated;
  }

  // Load service for duration + price
  const [service] = await db
    .select()
    .from(servicesTable)
    .where(and(eq(servicesTable.id, serviceId), eq(servicesTable.tenantId, tenant.id)))
    .limit(1);

  if (!service) {
    res.status(404).json({ error: "Service not found" });
    return;
  }

  // Create appointment
  const [appointment] = await db
    .insert(appointmentsTable)
    .values({
      tenantId: tenant.id,
      clientId: client.id,
      professionalId,
      serviceId,
      scheduledAt: new Date(scheduledAt),
      durationMinutes: service.durationMinutes,
      price: service.price,
      status: "pending",
      notes: notes ?? null,
    })
    .returning();

  // Create notification for the admin
  await db.insert(notificationsTable).values({
    tenantId: tenant.id,
    type: "appointment",
    title: "Novo agendamento recebido",
    message: `${clientName} agendou ${service.name}`,
    read: false,
  });

  res.status(201).json({
    appointment: {
      ...appointment,
      scheduledAt: appointment.scheduledAt instanceof Date
        ? appointment.scheduledAt.toISOString()
        : appointment.scheduledAt,
      createdAt: appointment.createdAt instanceof Date
        ? appointment.createdAt.toISOString()
        : appointment.createdAt,
    },
    client: {
      ...client,
      createdAt: client.createdAt instanceof Date ? client.createdAt.toISOString() : client.createdAt,
    },
  });
});

export default router;
