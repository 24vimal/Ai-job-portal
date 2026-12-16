import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/session";
import { UpdateCompanySchema } from "@/lib/validation/schemas";
import { jsonSuccess, jsonError, handleApiError } from "@/lib/api-response";
import { logAuditEvent } from "@/lib/services/audit";

export async function GET() {
  try {
    const user = await requireAuth(["RECRUITER", "ADMIN"]);
    const company = await prisma.company.findUnique({
      where: { recruiterId: user.id },
      include: {
        jobs: {
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!company) {
      return jsonError("NOT_FOUND", "Company profile not found", 404);
    }

    return jsonSuccess(company);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const user = await requireAuth(["RECRUITER", "ADMIN"]);
    const body = await req.json();
    const validated = UpdateCompanySchema.parse(body);

    const existing = await prisma.company.findUnique({
      where: { recruiterId: user.id },
    });

    let company;
    if (existing) {
      company = await prisma.company.update({
        where: { recruiterId: user.id },
        data: validated,
      });
    } else {
      company = await prisma.company.create({
        data: {
          recruiterId: user.id,
          name: validated.name || "My Company",
          website: validated.website,
          industry: validated.industry,
          size: validated.size,
          location: validated.location,
          description: validated.description,
        },
      });
    }

    await logAuditEvent({
      userId: user.id,
      action: "COMPANY_UPDATED",
      entityType: "COMPANY",
      entityId: company.id,
    });

    return jsonSuccess(company, "Company profile updated successfully");
  } catch (error) {
    return handleApiError(error);
  }
}
