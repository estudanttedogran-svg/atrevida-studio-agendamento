import { Router } from "express";
import { db } from "@workspace/db";
import { clientsTable } from "@workspace/db";
import { eq, and, ilike } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../middlewares/auth";
import { CreateClientBody, UpdateClientBody, ListClientsQueryParams } from "@workspace/api-zod";

const router = Router();

router.get("/clients", requireAuth, async (req: AuthRequest, res) => {
  const params = ListClientsQueryParams.parse(req.query);
  let query = db.select().from(clientsTable).where(eq(clientsTable.tenantId, req.tenantId!));

  if (params.search) {
    query = db
      .select()
      .from(clientsTable)
      .where(and(eq(clientsTable.tenantId, req.tenantId!), ilike(clientsTable.name, `%${params.search}%`)));
  }

  const clients = await query;
  res.json(clients.map((c) => ({
    ...c,
    lastVisitAt: c.lastVisitAt ? c.lastVisitAt.toISOString() : null,
    createdAt: c.createdAt.toISOString(),
  })));
});

router.post("/clients", requireAuth, async (req: AuthRequest, res) => {
  const body = CreateClientBody.parse(req.body);
  const [client] = await db
    .insert(clientsTable)
    .values({ ...body, tenantId: req.tenantId! })
    .returning();

  res.status(201).json({ ...client, lastVisitAt: client.lastVisitAt ? client.lastVisitAt.toISOString() : null, createdAt: client.createdAt.toISOString() });
});

router.get("/clients/:id", requireAuth, async (req: AuthRequest, res) => {
  const client = await db
    .select()
    .from(clientsTable)
    .where(and(eq(clientsTable.id, req.params.id), eq(clientsTable.tenantId, req.tenantId!)))
    .limit(1);

  if (!client.length) {
    res.status(404).json({ error: "Client not found" });
    return;
  }
  const c = client[0];
  res.json({ ...c, lastVisitAt: c.lastVisitAt ? c.lastVisitAt.toISOString() : null, createdAt: c.createdAt.toISOString() });
});

router.patch("/clients/:id", requireAuth, async (req: AuthRequest, res) => {
  const body = UpdateClientBody.parse(req.body);
  const [updated] = await db
    .update(clientsTable)
    .set(body)
    .where(and(eq(clientsTable.id, req.params.id), eq(clientsTable.tenantId, req.tenantId!)))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Client not found" });
    return;
  }
  res.json({ ...updated, lastVisitAt: updated.lastVisitAt ? updated.lastVisitAt.toISOString() : null, createdAt: updated.createdAt.toISOString() });
});

router.delete("/clients/:id", requireAuth, async (req: AuthRequest, res) => {
  await db
    .delete(clientsTable)
    .where(and(eq(clientsTable.id, req.params.id), eq(clientsTable.tenantId, req.tenantId!)));
  res.status(204).send();
});

export default router;
