import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/session";
import { jsonSuccess, jsonError, handleApiError } from "@/lib/api-response";
import { logAuditEvent } from "@/lib/services/audit";

export async function GET() {
  try {
    await requireAuth(["ADMIN"]);

    const jobs = await prisma.job.findMany({
      include: {
        company: true,
        recruiter: { select: { id: true, name: true, email: true } },
        _count: { select: { applications: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const formatted = jobs.map((j) => ({
      ...j,
      requiredSkills: JSON.parse(j.requiredSkills || "[]"),
      preferredSkills: JSON.parse(j.preferredSkills || "[]"),
      applicantCount: j._count.applications,
    }));

    return jsonSuccess(formatted);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireAuth(["ADMIN"]);
    const { jobId, status } = await req.json();

    if (!jobId || !["DRAFT", "PUBLISHED", "PAUSED", "CLOSED", "ARCHIVED"].includes(status)) {
      return jsonError("INVALID_INPUT", "Valid jobId and status required", 400);
    }

    const updated = await prisma.job.update({
      where: { id: jobId },
      data: { status },
      include: { company: true },
    });

    await logAuditEvent({
      userId: admin.id,
      action: "ADMIN_JOB_STATUS_UPDATED",
      entityType: "JOB",
      entityId: jobId,
      details: { title: updated.title, newStatus: status },
    });

    return jsonSuccess(updated, `Job status updated to ${status}`);
  } catch (error) {
    return handleApiError(error);
  }
}
