import { Router } from "express";
import { db } from "@workspace/db";
import { appointmentsTable, clientsTable, professionalsTable, servicesTable, notificationsTable } from "@workspace/db";
import { eq, and, count, sum, gte, lte } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../middlewares/auth";

const router = Router();

router.get("/dashboard/summary", requireAuth, async (req: AuthRequest, res) => {
  const tenantId = req.tenantId!;
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayEnd = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000);
  const weekStart = new Date(todayStart.getTime() - 7 * 24 * 60 * 60 * 1000);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const [
    [todayAppointments],
    [weekAppointments],
    [monthAppointments],
    [clientsCount],
    [professionalsCount],
    [servicesCount],
    [pendingNotifications],
    [revenueToday],
    [revenueMonth],
  ] = await Promise.all([
    db.select({ count: count() }).from(appointmentsTable).where(and(eq(appointmentsTable.tenantId, tenantId), gte(appointmentsTable.scheduledAt, todayStart), lte(appointmentsTable.scheduledAt, todayEnd))),
    db.select({ count: count() }).from(appointmentsTable).where(and(eq(appointmentsTable.tenantId, tenantId), gte(appointmentsTable.scheduledAt, weekStart))),
    db.select({ count: count() }).from(appointmentsTable).where(and(eq(appointmentsTable.tenantId, tenantId), gte(appointmentsTable.scheduledAt, monthStart))),
    db.select({ count: count() }).from(clientsTable).where(eq(clientsTable.tenantId, tenantId)),
    db.select({ count: count() }).from(professionalsTable).where(and(eq(professionalsTable.tenantId, tenantId), eq(professionalsTable.active, true))),
    db.select({ count: count() }).from(servicesTable).where(and(eq(servicesTable.tenantId, tenantId), eq(servicesTable.active, true))),
    db.select({ count: count() }).from(notificationsTable).where(and(eq(notificationsTable.tenantId, tenantId), eq(notificationsTable.read, false))),
    db.select({ total: sum(appointmentsTable.price) }).from(appointmentsTable).where(and(eq(appointmentsTable.tenantId, tenantId), gte(appointmentsTable.scheduledAt, todayStart), lte(appointmentsTable.scheduledAt, todayEnd))),
    db.select({ total: sum(appointmentsTable.price) }).from(appointmentsTable).where(and(eq(appointmentsTable.tenantId, tenantId), gte(appointmentsTable.scheduledAt, monthStart))),
  ]);

  res.json({
    totalAppointmentsToday: todayAppointments.count,
    appointmentsThisMonth: monthAppointments.count,
    totalClientsCount: clientsCount.count,
    totalProfessionalsCount: professionalsCount.count,
    totalServicesCount: servicesCount.count,
    appointmentsThisWeek: weekAppointments.count,
    pendingNotificationsCount: pendingNotifications.count,
    revenueToday: Number(revenueToday.total ?? 0),
    revenueThisMonth: Number(revenueMonth.total ?? 0),
  });
});

router.get("/dashboard/today-appointments", requireAuth, async (req: AuthRequest, res) => {
  const tenantId = req.tenantId!;
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayEnd = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000);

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
    .where(and(
      eq(appointmentsTable.tenantId, tenantId),
      gte(appointmentsTable.scheduledAt, todayStart),
      lte(appointmentsTable.scheduledAt, todayEnd),
    ));

  res.json(appointments.map((a) => ({
    ...a,
    price: Number(a.price),
    scheduledAt: a.scheduledAt.toISOString(),
    createdAt: a.createdAt.toISOString(),
    clientName: a.clientName ?? "",
    professionalName: a.professionalName ?? "",
    serviceName: a.serviceName ?? "",
  })));
});

export default router;
