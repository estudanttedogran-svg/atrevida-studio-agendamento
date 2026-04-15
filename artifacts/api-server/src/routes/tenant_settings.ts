import { Router } from "express";
import { db } from "@workspace/db";
import { tenantSettingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../middlewares/auth";

const router = Router();

// GET /api/tenant-settings
// Returns settings for the current tenant, creating defaults if none exist
router.get("/tenant-settings", requireAuth, async (req, res) => {
  const { tenantId } = req as AuthRequest;

  let [settings] = await db
    .select()
    .from(tenantSettingsTable)
    .where(eq(tenantSettingsTable.tenantId, tenantId))
    .limit(1);

  // Auto-create defaults on first access
  if (!settings) {
    [settings] = await db
      .insert(tenantSettingsTable)
      .values({ tenantId })
      .returning();
  }

  res.json(settings);
});

// PUT /api/tenant-settings
// Upserts settings for the current tenant
router.put("/tenant-settings", requireAuth, async (req, res) => {
  const { tenantId } = req as AuthRequest;

  const { intervalMinutesDefault, maxBookingDaysAhead, autoConfirm, timezone } = req.body as {
    intervalMinutesDefault?: number;
    maxBookingDaysAhead?: number;
    autoConfirm?: boolean;
    timezone?: string;
  };

  const patch: Record<string, unknown> = { updatedAt: new Date() };
  if (intervalMinutesDefault !== undefined) patch.intervalMinutesDefault = intervalMinutesDefault;
  if (maxBookingDaysAhead !== undefined) patch.maxBookingDaysAhead = maxBookingDaysAhead;
  if (autoConfirm !== undefined) patch.autoConfirm = autoConfirm;
  if (timezone !== undefined) patch.timezone = timezone;

  // Upsert: update if exists, insert if not
  const existing = await db
    .select({ id: tenantSettingsTable.id })
    .from(tenantSettingsTable)
    .where(eq(tenantSettingsTable.tenantId, tenantId))
    .limit(1);

  let result;
  if (existing.length > 0) {
    [result] = await db
      .update(tenantSettingsTable)
      .set(patch)
      .where(eq(tenantSettingsTable.tenantId, tenantId))
      .returning();
  } else {
    [result] = await db
      .insert(tenantSettingsTable)
      .values({ tenantId, ...patch })
      .returning();
  }

  res.json(result);
});

export default router;
