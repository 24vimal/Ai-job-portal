import { prisma } from "@/lib/db/prisma";

export async function logAuditEvent({
  userId,
  action,
  entityType,
  entityId,
  details,
  ipAddress,
}: {
  userId?: string;
  action: string;
  entityType: string;
  entityId?: string;
  details?: Record<string, unknown> | string;
  ipAddress?: string;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        userId,
        action,
        entityType,
        entityId,
        details: typeof details === "object" ? JSON.stringify(details) : details,
        ipAddress,
      },
    });
  } catch (err) {
    console.error("Failed to log audit event:", err);
  }
}
