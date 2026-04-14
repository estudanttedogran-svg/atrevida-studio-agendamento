import { Router } from "express";
import { db } from "@workspace/db";
import { tenantsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../middlewares/auth";

const router = Router();

router.get("/tenants/current", requireAuth, async (req: AuthRequest, res) => {
  const tenant = await db
    .select()
    .from(tenantsTable)
    .where(eq(tenantsTable.id, req.tenantId!))
    .limit(1);

  if (!tenant.length) {
    res.status(404).json({ error: "Tenant not found" });
    return;
  }

  const t = tenant[0];
  res.json({
    id: t.id,
    name: t.name,
    slug: t.slug,
    active: t.active,
    whatsappContact: t.whatsappContact,
    createdAt: t.createdAt.toISOString(),
  });
});

export default router;
