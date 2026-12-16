import { prisma } from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/session";
import { jsonSuccess, handleApiError } from "@/lib/api-response";

export async function GET() {
  try {
    const user = await requireAuth();

    const resumes = await prisma.resume.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
    });

    const formatted = resumes.map((r) => ({
      ...r,
      parsedSkills: r.parsedSkills ? JSON.parse(r.parsedSkills) : [],
      parsedEducation: r.parsedEducation ? JSON.parse(r.parsedEducation) : null,
    }));

    return jsonSuccess(formatted);
  } catch (error) {
    return handleApiError(error);
  }
}
