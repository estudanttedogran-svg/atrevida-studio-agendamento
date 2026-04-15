import { pgTable, uuid, integer, boolean, timestamp, text, index, unique } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { tenantsTable } from "./tenants";

export const tenantSettingsTable = pgTable(
  "tenant_settings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id").notNull().references(() => tenantsTable.id).unique(),
    intervalMinutesDefault: integer("interval_minutes_default").notNull().default(10),
    maxBookingDaysAhead: integer("max_booking_days_ahead").notNull().default(30),
    autoConfirm: boolean("auto_confirm").notNull().default(false),
    timezone: text("timezone").notNull().default("UTC-3"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => ({
    tenantIdx: index("idx_tenant_settings_tenant_id").on(table.tenantId),
  })
);

export const insertTenantSettingsSchema = createInsertSchema(tenantSettingsTable).omit({ id: true, createdAt: true, updatedAt: true });
export const updateTenantSettingsSchema = insertTenantSettingsSchema.partial().omit({ tenantId: true });
export type InsertTenantSettings = z.infer<typeof insertTenantSettingsSchema>;
export type UpdateTenantSettings = z.infer<typeof updateTenantSettingsSchema>;
export type TenantSettings = typeof tenantSettingsTable.$inferSelect;
