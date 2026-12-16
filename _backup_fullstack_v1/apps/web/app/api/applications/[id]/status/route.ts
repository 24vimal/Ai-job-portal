import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/session";
import { UpdateApplicationStatusSchema } from "@/lib/validation/schemas";
import { jsonSuccess, jsonError, handleApiError } from "@/lib/api-response";
import { logAuditEvent } from "@/lib/services/audit";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth(["RECRUITER", "ADMIN"]);
    const { id: applicationId } = await params;
    const body = await req.json();
    const validated = UpdateApplicationStatusSchema.parse(body);

    const application = await prisma.application.findUnique({
      where: { id: applicationId },
      include: {
        job: true,
        applicant: { select: { id: true, email: true, name: true } },
      },
    });

    if (!application) {
      return jsonError("NOT_FOUND", "Application not found", 404);
    }

    // Recruiter ownership check
    if (user.role !== "ADMIN" && application.job.recruiterId !== user.id) {
      return jsonError("FORBIDDEN", "You do not own the job posting for this application", 403);
    }

    // Update application status
    const updated = await prisma.application.update({
      where: { id: applicationId },
      data: {
        status: validated.status,
        ...(validated.notes ? { notes: validated.notes } : {}),
      },
    });

    // Append to status history audit trail
    await prisma.applicationStatusHistory.create({
      data: {
        applicationId,
        status: validated.status,
        notes: validated.notes || `Status updated to ${validated.status}`,
        changedById: user.id,
      },
    });

    // Notify the candidate in-app
    await prisma.notification.create({
      data: {
        userId: application.applicantId,
        title: "Application Status Changed",
        message: `Your application for "${application.job.title}" has been updated to "${validated.status.replace("_", " ")}".`,
        link: "/applications",
        type: "APPLICATION_UPDATE",
      },
    });

    await logAuditEvent({
      userId: user.id,
      action: "APPLICATION_STATUS_UPDATED",
      entityType: "APPLICATION",
      entityId: applicationId,
      details: {
        previousStatus: application.status,
        newStatus: validated.status,
        candidateEmail: application.applicant.email,
      },
    });

    return jsonSuccess(updated, `Status updated to ${validated.status}`);
  } catch (error) {
    return handleApiError(error);
  }
}
