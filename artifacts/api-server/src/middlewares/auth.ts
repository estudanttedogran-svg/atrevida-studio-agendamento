import type { Request, Response, NextFunction } from "express";
import { verifySupabaseToken } from "../lib/supabase";
import { db } from "@workspace/db";
import { adminUsersTable, tenantsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

export interface AuthRequest extends Request {
  userId?: string;
  tenantId?: string;
  userEmail?: string;
}

export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const token = authHeader.replace("Bearer ", "");
  const user = await verifySupabaseToken(token);

  if (!user) {
    res.status(401).json({ error: "Invalid token" });
    return;
  }

  const adminUser = await db
    .select()
    .from(adminUsersTable)
    .where(eq(adminUsersTable.supabaseUserId, user.id))
    .limit(1);

  if (!adminUser.length) {
    // Auto-provision: find tenant by email domain or use first tenant
    const tenants = await db.select().from(tenantsTable).where(eq(tenantsTable.active, true)).limit(1);
    if (!tenants.length) {
      res.status(401).json({ error: "No active tenant found" });
      return;
    }
    // Create admin user record
    const [newAdminUser] = await db
      .insert(adminUsersTable)
      .values({
        tenantId: tenants[0].id,
        supabaseUserId: user.id,
        email: user.email ?? "",
      })
      .returning();

    req.userId = user.id;
    req.tenantId = newAdminUser.tenantId;
    req.userEmail = user.email;
  } else {
    req.userId = user.id;
    req.tenantId = adminUser[0].tenantId;
    req.userEmail = user.email;
  }

  next();
}
