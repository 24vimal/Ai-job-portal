import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/session";
import { jsonSuccess, jsonError, handleApiError } from "@/lib/api-response";
import { logAuditEvent } from "@/lib/services/audit";

export async function GET() {
  try {
    await requireAuth(["ADMIN"]);

    const companies = await prisma.company.findMany({
      include: {
        recruiter: {
          select: { id: true, name: true, email: true, status: true },
        },
        _count: {
          select: { jobs: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const formatted = companies.map((c) => ({
      ...c,
      jobCount: c._count.jobs,
    }));

    return jsonSuccess(formatted);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireAuth(["ADMIN"]);
    const { companyId, verified } = await req.json();

    if (!companyId || typeof verified !== "boolean") {
      return jsonError("INVALID_INPUT", "Valid companyId and boolean verified required", 400);
    }

    const updated = await prisma.company.update({
      where: { id: companyId },
      data: { verified },
    });

    await logAuditEvent({
      userId: admin.id,
      action: "COMPANY_VERIFICATION_UPDATED",
      entityType: "COMPANY",
      entityId: companyId,
      details: { verified },
    });

    return jsonSuccess(updated, `Company verification status updated`);
  } catch (error) {
    return handleApiError(error);
  }
}
