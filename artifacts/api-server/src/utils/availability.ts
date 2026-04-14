import { db } from "@workspace/db";
import { professionalsTable, servicesTable, appointmentsTable, slotReservationsTable } from "@workspace/db";
import { eq, and, gte, lt, or } from "drizzle-orm";

const DAYS_MAP: Record<string, number> = {
  domingo: 0,
  segunda: 1,
  terca: 2,
  quarta: 3,
  quinta: 4,
  sexta: 5,
  sabado: 6,
};

function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export async function getAvailableSlots(
  professionalId: string,
  serviceId: string,
  date: string,
  tenantId: string
): Promise<string[]> {
  // 1. Load professional and service
  const [professional] = await db
    .select()
    .from(professionalsTable)
    .where(and(eq(professionalsTable.id, professionalId), eq(professionalsTable.tenantId, tenantId)))
    .limit(1);

  const [service] = await db
    .select()
    .from(servicesTable)
    .where(and(eq(servicesTable.id, serviceId), eq(servicesTable.tenantId, tenantId)))
    .limit(1);

  if (!professional || !service) return [];

  // 2. Check if the date falls on a working day
  const dateObj = new Date(date + "T12:00:00Z"); // noon UTC to avoid timezone day shift
  const dayOfWeek = dateObj.getUTCDay(); // 0=sunday ... 6=saturday

  const workingDays = professional.workingDays ?? [];
  const workingDayNumbers = workingDays.map((d: string) => DAYS_MAP[d.toLowerCase()] ?? -1);
  if (!workingDayNumbers.includes(dayOfWeek)) return [];

  // 3. Get working hours
  const startMinutes = timeToMinutes(professional.workingHoursStart);
  const endMinutes = timeToMinutes(professional.workingHoursEnd);
  const interval = service.intervalOverrideMinutes ?? professional.intervalMinutes;
  const duration = service.durationMinutes;

  // 4. Load existing appointments for that day
  const dayStart = new Date(date + "T00:00:00.000Z");
  const dayEnd = new Date(date + "T23:59:59.999Z");

  const existingAppointments = await db
    .select()
    .from(appointmentsTable)
    .where(
      and(
        eq(appointmentsTable.professionalId, professionalId),
        eq(appointmentsTable.tenantId, tenantId),
        gte(appointmentsTable.scheduledAt, dayStart),
        lt(appointmentsTable.scheduledAt, dayEnd)
      )
    );

  // 5. Load active slot reservations for that day
  const activeReservations = await db
    .select()
    .from(slotReservationsTable)
    .where(
      and(
        eq(slotReservationsTable.professionalId, professionalId),
        eq(slotReservationsTable.tenantId, tenantId),
        eq(slotReservationsTable.date, date),
        eq(slotReservationsTable.status, "pending"),
        gte(slotReservationsTable.expiresAt, new Date())
      )
    );

  // 6. Build blocked intervals from appointments
  type Interval = { start: number; end: number };
  const blockedIntervals: Interval[] = [];

  for (const appt of existingAppointments) {
    if (appt.status === "cancelled") continue;
    const apptMinutes = appt.scheduledAt.getUTCHours() * 60 + appt.scheduledAt.getUTCMinutes();
    blockedIntervals.push({ start: apptMinutes, end: apptMinutes + appt.durationMinutes });
  }

  for (const res of activeReservations) {
    const resMinutes = timeToMinutes(res.startTime);
    // We need to get the service duration for the reserved service
    const [resSvc] = await db
      .select()
      .from(servicesTable)
      .where(eq(servicesTable.id, res.serviceId))
      .limit(1);
    if (resSvc) {
      blockedIntervals.push({ start: resMinutes, end: resMinutes + resSvc.durationMinutes });
    }
  }

  // 7. Generate slots at 30-minute intervals from professional's start time
  const SLOT_STEP = 30;
  const slots: string[] = [];

  for (let slotStart = startMinutes; slotStart + duration + interval <= endMinutes; slotStart += SLOT_STEP) {
    const slotEnd = slotStart + duration;

    // Check overlap with blocked intervals
    const isBlocked = blockedIntervals.some(
      (b) => slotStart < b.end && slotEnd > b.start
    );

    if (!isBlocked) {
      slots.push(minutesToTime(slotStart));
    }
  }

  return slots;
}
