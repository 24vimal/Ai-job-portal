import { prisma } from "@/lib/db/prisma";
import { getSessionUser } from "@/lib/auth/session";
import { jsonSuccess, jsonError, handleApiError } from "@/lib/api-response";

export async function GET() {
  try {
    const session = await getSessionUser();
    if (!session) {
      return jsonError("UNAUTHORIZED", "Not authenticated", 401);
    }

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      include: {
        company: true,
        resumes: {
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
    });

    if (!user || user.status === "SUSPENDED") {
      return jsonError("UNAUTHORIZED", "User not found or suspended", 401);
    }

    // Parse JSON fields for cleaner frontend consumption
    const parsedUser = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      phone: user.phone,
      location: user.location,
      headline: user.headline,
      summary: user.summary,
      skills: user.skills ? JSON.parse(user.skills) : [],
      education: user.education ? JSON.parse(user.education) : [],
      experience: user.experience ? JSON.parse(user.experience) : [],
      projects: user.projects ? JSON.parse(user.projects) : [],
      certifications: user.certifications ? JSON.parse(user.certifications) : [],
      linkedinUrl: user.linkedinUrl,
      githubUrl: user.githubUrl,
      portfolioUrl: user.portfolioUrl,
      company: user.company,
      resume: user.resumes[0] || null,
      status: user.status,
    };

    return jsonSuccess(parsedUser);
  } catch (error) {
    return handleApiError(error);
  }
}
