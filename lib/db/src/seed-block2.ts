import { db } from ".";
import { professionalsTable, servicesTable, serviceProfessionalsTable } from "./schema";
import { eq, and } from "drizzle-orm";

const TENANT_ID = "bde9f46e-812c-44e7-bd08-532518422e5e";

async function seedBlock2() {
  console.log("Seeding Block 2 data...");

  // Get existing professionals
  const professionals = await db
    .select()
    .from(professionalsTable)
    .where(eq(professionalsTable.tenantId, TENANT_ID));

  const carol = professionals.find(p => p.name === "Carol Ribeiro");
  const renata = professionals.find(p => p.name === "Renata Alves");
  const juliana = professionals.find(p => p.name === "Juliana Costa");

  if (!carol || !renata || !juliana) {
    console.error("Professionals not found:", professionals.map(p => p.name));
    return;
  }

  // Update Carol Ribeiro
  await db.update(professionalsTable).set({
    bio: "Especialista em coloração e cortes femininos com mais de 10 anos de experiência. Formada pela L'Oréal Academy, trabalha com técnicas modernas de mechas e balayage.",
    whatsapp: "5548991855348",
    workingDays: ["segunda", "terca", "quarta", "quinta", "sexta", "sabado"],
    workingHoursStart: "09:00",
    workingHoursEnd: "18:00",
    intervalMinutes: 10,
    specialties: ["Coloração", "Corte", "Mechas"],
  }).where(and(eq(professionalsTable.id, carol.id), eq(professionalsTable.tenantId, TENANT_ID)));
  console.log("Updated Carol Ribeiro");

  // Update Renata Alves
  await db.update(professionalsTable).set({
    bio: "Especialista em tratamentos capilares e escova progressiva. Certificada pelo SENAC e especializada em técnicas de recuperação capilar.",
    whatsapp: "5548991855349",
    workingDays: ["segunda", "terca", "quarta", "quinta", "sexta", "sabado"],
    workingHoursStart: "09:00",
    workingHoursEnd: "18:00",
    intervalMinutes: 10,
    specialties: ["Escova", "Tratamentos"],
  }).where(and(eq(professionalsTable.id, renata.id), eq(professionalsTable.tenantId, TENANT_ID)));
  console.log("Updated Renata Alves");

  // Update Juliana Costa
  await db.update(professionalsTable).set({
    bio: "Especialista em manicure, pedicure e nail art. Com técnica refinada e atenção aos detalhes, oferece atendimento cuidadoso e resultados impecáveis.",
    whatsapp: "5548991855350",
    workingDays: ["segunda", "terca", "quarta", "quinta", "sexta", "sabado"],
    workingHoursStart: "09:00",
    workingHoursEnd: "18:00",
    intervalMinutes: 10,
    specialties: ["Manicure", "Pedicure", "Nail Art"],
  }).where(and(eq(professionalsTable.id, juliana.id), eq(professionalsTable.tenantId, TENANT_ID)));
  console.log("Updated Juliana Costa");

  // Get services
  const services = await db
    .select()
    .from(servicesTable)
    .where(eq(servicesTable.tenantId, TENANT_ID));

  const svcMap = Object.fromEntries(services.map(s => [s.name, s.id]));
  console.log("Services found:", Object.keys(svcMap));

  // Clear existing service-professional relationships
  await db.delete(serviceProfessionalsTable).where(eq(serviceProfessionalsTable.tenantId, TENANT_ID));
  console.log("Cleared existing service-professional relationships");

  // Insert service-professional relationships
  const relationships = [
    { svcName: "Corte Feminino", profId: carol.id },
    { svcName: "Coloração Completa", profId: carol.id },
    { svcName: "Mechas/Balayage", profId: carol.id },
    { svcName: "Escova Progressiva", profId: renata.id },
    { svcName: "Hidratação Capilar", profId: renata.id },
    { svcName: "Manicure", profId: juliana.id },
    { svcName: "Pedicure", profId: juliana.id },
  ];

  for (const { svcName, profId } of relationships) {
    const svcId = svcMap[svcName];
    if (!svcId) {
      console.warn(`Service not found: ${svcName}`);
      continue;
    }
    await db.insert(serviceProfessionalsTable).values({
      tenantId: TENANT_ID,
      serviceId: svcId,
      professionalId: profId,
    });
    console.log(`Linked ${svcName} -> ${profId}`);
  }

  console.log("Block 2 seed complete!");
  process.exit(0);
}

seedBlock2().catch(e => {
  console.error(e);
  process.exit(1);
});
