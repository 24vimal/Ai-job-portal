import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/session";
import { UpdateJobSchema } from "@/lib/validation/schemas";
import { jsonSuccess, jsonError, handleApiError } from "@/lib/api-response";
import { logAuditEvent } from "@/lib/services/audit";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const job = await prisma.job.findUnique({
      where: { id },
      include: {
        company: true,
        _count: { select: { applications: true } },
      },
    });

    if (!job) {
      return jsonError("NOT_FOUND", "Job not found", 404);
    }

    // Increment views count asynchronously
    await prisma.job.update({
      where: { id },
      data: { viewsCount: { increment: 1 } },
    });

    return jsonSuccess({
      ...job,
      requiredSkills: JSON.parse(job.requiredSkills || "[]"),
      preferredSkills: JSON.parse(job.preferredSkills || "[]"),
      applicantCount: job._count.applications,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth(["RECRUITER", "ADMIN"]);
    const { id } = await params;
    const body = await req.json();
    const validated = UpdateJobSchema.parse(body);

    const existing = await prisma.job.findUnique({
      where: { id },
    });

    if (!existing) {
      return jsonError("NOT_FOUND", "Job not found", 404);
    }

    // Ownership check: must be job owner or ADMIN
    if (user.role !== "ADMIN" && existing.recruiterId !== user.id) {
      return jsonError("FORBIDDEN", "You do not own this job listing", 403);
    }

    const updated = await prisma.job.update({
      where: { id },
      data: {
        ...(validated.title ? { title: validated.title } : {}),
        ...(validated.description ? { description: validated.description } : {}),
        ...(validated.location ? { location: validated.location } : {}),
        ...(validated.workMode ? { workMode: validated.workMode } : {}),
        ...(validated.employmentType ? { employmentType: validated.employmentType } : {}),
        ...(validated.salaryMin !== undefined ? { salaryMin: validated.salaryMin } : {}),
        ...(validated.salaryMax !== undefined ? { salaryMax: validated.salaryMax } : {}),
        ...(validated.experienceYears !== undefined ? { experienceYears: validated.experienceYears } : {}),
        ...(validated.requiredSkills ? { requiredSkills: JSON.stringify(validated.requiredSkills) } : {}),
        ...(validated.preferredSkills ? { preferredSkills: JSON.stringify(validated.preferredSkills) } : {}),
        ...(validated.educationLevel !== undefined ? { educationLevel: validated.educationLevel } : {}),
        ...(validated.deadline ? { deadline: new Date(validated.deadline) } : {}),
        ...(validated.status ? { status: validated.status } : {}),
      },
      include: { company: true },
    });

    await logAuditEvent({
      userId: user.id,
      action: "JOB_UPDATED",
      entityType: "JOB",
      entityId: id,
    });

    return jsonSuccess({
      ...updated,
      requiredSkills: JSON.parse(updated.requiredSkills || "[]"),
      preferredSkills: JSON.parse(updated.preferredSkills || "[]"),
    }, "Job updated successfully");
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth(["RECRUITER", "ADMIN"]);
    const { id } = await params;

    const existing = await prisma.job.findUnique({
      where: { id },
    });

    if (!existing) {
      return jsonError("NOT_FOUND", "Job not found", 404);
    }

    if (user.role !== "ADMIN" && existing.recruiterId !== user.id) {
      return jsonError("FORBIDDEN", "You do not own this job listing", 403);
    }

    // Soft delete / archive to preserve candidate history
    const archived = await prisma.job.update({
      where: { id },
      data: { status: "ARCHIVED" },
    });

    await logAuditEvent({
      userId: user.id,
      action: "JOB_ARCHIVED",
      entityType: "JOB",
      entityId: id,
    });

    return jsonSuccess(archived, "Job archived successfully");
  } catch (error) {
    return handleApiError(error);
  }
}
