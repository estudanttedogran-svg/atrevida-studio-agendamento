import { pgTable, uuid } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { tenantsTable } from "./tenants";
import { servicesTable } from "./services";
import { professionalsTable } from "./professionals";

export const serviceProfessionalsTable = pgTable("service_professionals", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenantsTable.id),
  serviceId: uuid("service_id").notNull().references(() => servicesTable.id, { onDelete: "cascade" }),
  professionalId: uuid("professional_id").notNull().references(() => professionalsTable.id, { onDelete: "cascade" }),
});

export const insertServiceProfessionalSchema = createInsertSchema(serviceProfessionalsTable).omit({ id: true });
export type InsertServiceProfessional = z.infer<typeof insertServiceProfessionalSchema>;
export type ServiceProfessional = typeof serviceProfessionalsTable.$inferSelect;
