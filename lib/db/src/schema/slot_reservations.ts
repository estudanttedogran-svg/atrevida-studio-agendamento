import { pgTable, text, boolean, timestamp, uuid, date, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { tenantsTable } from "./tenants";
import { professionalsTable } from "./professionals";
import { servicesTable } from "./services";

export const slotReservationsTable = pgTable(
  "slot_reservations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").notNull().references(() => tenantsTable.id),
    professionalId: uuid("professional_id").notNull().references(() => professionalsTable.id, { onDelete: "cascade" }),
    serviceId: uuid("service_id").notNull().references(() => servicesTable.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    startTime: text("start_time").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    status: text("status").notNull().default("pending"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    tenantExpiresAtIdx: index("idx_slot_reservations_tenant_expires").on(
      table.tenantId,
      table.expiresAt
    ),
  })
);

export const insertSlotReservationSchema = createInsertSchema(slotReservationsTable).omit({ id: true, createdAt: true });
export type InsertSlotReservation = z.infer<typeof insertSlotReservationSchema>;
export type SlotReservation = typeof slotReservationsTable.$inferSelect;
