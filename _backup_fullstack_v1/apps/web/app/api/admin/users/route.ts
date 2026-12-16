import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/session";
import { jsonSuccess, jsonError, handleApiError } from "@/lib/api-response";
import { logAuditEvent } from "@/lib/services/audit";

export async function GET() {
  try {
    const admin = await requireAuth(["ADMIN"]);

    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        location: true,
        createdAt: true,
        company: { select: { id: true, name: true } },
        _count: {
          select: {
            applications: true,
            jobs: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return jsonSuccess(users);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireAuth(["ADMIN"]);
    const { userId, status } = await req.json();

    if (!userId || !["ACTIVE", "SUSPENDED"].includes(status)) {
      return jsonError("INVALID_INPUT", "Valid userId and status (ACTIVE, SUSPENDED) required", 400);
    }

    if (userId === admin.id) {
      return jsonError("FORBIDDEN", "You cannot modify your own administrative status", 403);
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { status },
      select: { id: true, email: true, name: true, role: true, status: true },
    });

    await logAuditEvent({
      userId: admin.id,
      action: "USER_STATUS_UPDATED",
      entityType: "USER",
      entityId: userId,
      details: { newStatus: status, targetEmail: updated.email },
    });

    return jsonSuccess(updated, `User status updated to ${status}`);
  } catch (error) {
    return handleApiError(error);
  }
}
