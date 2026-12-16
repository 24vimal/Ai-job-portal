import { prisma } from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/session";
import { jsonSuccess, handleApiError } from "@/lib/api-response";

export async function GET() {
  try {
    const user = await requireAuth(["JOB_SEEKER"]);

    const savedJobs = await prisma.savedJob.findMany({
      where: { userId: user.id },
      include: {
        job: {
          include: { company: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const formatted = savedJobs.map((s) => ({
      ...s.job,
      savedAt: s.createdAt,
      requiredSkills: JSON.parse(s.job.requiredSkills || "[]"),
      preferredSkills: JSON.parse(s.job.preferredSkills || "[]"),
      isSaved: true,
    }));

    return jsonSuccess(formatted);
  } catch (error) {
    return handleApiError(error);
  }
}
