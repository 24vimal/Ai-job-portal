import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/session";
import { UpdateProfileSchema } from "@/lib/validation/schemas";
import { jsonSuccess, handleApiError } from "@/lib/api-response";
import { logAuditEvent } from "@/lib/services/audit";

export async function GET() {
  try {
    const user = await requireAuth();
    const profile = await prisma.user.findUnique({
      where: { id: user.id },
      include: {
        resumes: {
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
    });

    if (!profile) {
      throw new Error("UNAUTHORIZED");
    }

    return jsonSuccess({
      id: profile.id,
      email: profile.email,
      name: profile.name,
      role: profile.role,
      phone: profile.phone,
      location: profile.location,
      headline: profile.headline,
      summary: profile.summary,
      skills: profile.skills ? JSON.parse(profile.skills) : [],
      education: profile.education ? JSON.parse(profile.education) : [],
      experience: profile.experience ? JSON.parse(profile.experience) : [],
      projects: profile.projects ? JSON.parse(profile.projects) : [],
      certifications: profile.certifications ? JSON.parse(profile.certifications) : [],
      linkedinUrl: profile.linkedinUrl,
      githubUrl: profile.githubUrl,
      portfolioUrl: profile.portfolioUrl,
      resume: profile.resumes[0] || null,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const user = await requireAuth();
    const body = await req.json();
    const validated = UpdateProfileSchema.parse(body);

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        ...(validated.name ? { name: validated.name } : {}),
        ...(validated.phone !== undefined ? { phone: validated.phone } : {}),
        ...(validated.location !== undefined ? { location: validated.location } : {}),
        ...(validated.headline !== undefined ? { headline: validated.headline } : {}),
        ...(validated.summary !== undefined ? { summary: validated.summary } : {}),
        ...(validated.skills !== undefined ? { skills: JSON.stringify(validated.skills) } : {}),
        ...(validated.education !== undefined ? { education: JSON.stringify(validated.education) } : {}),
        ...(validated.experience !== undefined ? { experience: JSON.stringify(validated.experience) } : {}),
        ...(validated.projects !== undefined ? { projects: JSON.stringify(validated.projects) } : {}),
        ...(validated.certifications !== undefined ? { certifications: JSON.stringify(validated.certifications) } : {}),
        ...(validated.linkedinUrl !== undefined ? { linkedinUrl: validated.linkedinUrl } : {}),
        ...(validated.githubUrl !== undefined ? { githubUrl: validated.githubUrl } : {}),
        ...(validated.portfolioUrl !== undefined ? { portfolioUrl: validated.portfolioUrl } : {}),
      },
    });

    await logAuditEvent({
      userId: user.id,
      action: "PROFILE_UPDATED",
      entityType: "USER",
      entityId: user.id,
    });

    return jsonSuccess({
      id: updated.id,
      email: updated.email,
      name: updated.name,
      phone: updated.phone,
      location: updated.location,
      headline: updated.headline,
      summary: updated.summary,
      skills: updated.skills ? JSON.parse(updated.skills) : [],
      education: updated.education ? JSON.parse(updated.education) : [],
      experience: updated.experience ? JSON.parse(updated.experience) : [],
      projects: updated.projects ? JSON.parse(updated.projects) : [],
      certifications: updated.certifications ? JSON.parse(updated.certifications) : [],
      linkedinUrl: updated.linkedinUrl,
      githubUrl: updated.githubUrl,
      portfolioUrl: updated.portfolioUrl,
    }, "Profile updated successfully");
  } catch (error) {
    return handleApiError(error);
  }
}
