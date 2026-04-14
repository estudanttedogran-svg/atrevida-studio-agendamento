import { Router } from "express";
import { db } from "@workspace/db";
import { adminUsersTable, tenantsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../middlewares/auth";

const router = Router();

router.get("/auth/me", requireAuth, async (req: AuthRequest, res) => {
  const tenant = await db
    .select()
    .from(tenantsTable)
    .where(eq(tenantsTable.id, req.tenantId!))
    .limit(1);

  if (!tenant.length) {
    res.status(404).json({ error: "Tenant not found" });
    return;
  }

  res.json({
    id: req.userId,
    email: req.userEmail,
    tenantId: req.tenantId,
    tenantName: tenant[0].name,
    tenantSlug: tenant[0].slug,
  });
});

export default router;
