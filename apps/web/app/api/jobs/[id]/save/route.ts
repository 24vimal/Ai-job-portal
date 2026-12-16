import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/session";
import { jsonSuccess, jsonError, handleApiError } from "@/lib/api-response";
import { logAuditEvent } from "@/lib/services/audit";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth(["JOB_SEEKER"]);
    const { id: jobId } = await params;

    const job = await prisma.job.findUnique({
      where: { id: jobId },
    });

    if (!job) {
      return jsonError("NOT_FOUND", "Job not found", 404);
    }

    const saved = await prisma.savedJob.upsert({
      where: {
        userId_jobId: {
          userId: user.id,
          jobId,
        },
      },
      update: {},
      create: {
        userId: user.id,
        jobId,
      },
    });

    await logAuditEvent({
      userId: user.id,
      action: "JOB_SAVED",
      entityType: "SAVED_JOB",
      entityId: saved.id,
    });

    return jsonSuccess(saved, "Job saved to your list");
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth(["JOB_SEEKER"]);
    const { id: jobId } = await params;

    await prisma.savedJob.deleteMany({
      where: {
        userId: user.id,
        jobId,
      },
    });

    return jsonSuccess(null, "Job removed from saved list");
  } catch (error) {
    return handleApiError(error);
  }
}
