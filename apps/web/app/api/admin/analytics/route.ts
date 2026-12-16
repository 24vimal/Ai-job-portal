import { prisma } from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/session";
import { jsonSuccess, handleApiError } from "@/lib/api-response";

export async function GET() {
  try {
    await requireAuth(["ADMIN"]);

    const [
      totalUsers,
      totalSeekers,
      totalRecruiters,
      totalCompanies,
      totalJobs,
      publishedJobs,
      totalApplications,
      applicationsByStatus,
      recentAuditLogs,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { role: "JOB_SEEKER" } }),
      prisma.user.count({ where: { role: "RECRUITER" } }),
      prisma.company.count(),
      prisma.job.count(),
      prisma.job.count({ where: { status: "PUBLISHED" } }),
      prisma.application.count(),
      prisma.application.groupBy({
        by: ["status"],
        _count: { status: true },
      }),
      prisma.auditLog.findMany({
        orderBy: { createdAt: "desc" },
        take: 20,
        include: {
          user: { select: { email: true, name: true, role: true } },
        },
      }),
    ]);

    const statusCounts: Record<string, number> = {};
    for (const item of applicationsByStatus) {
      statusCounts[item.status] = item._count.status;
    }

    return jsonSuccess({
      metrics: {
        totalUsers,
        totalSeekers,
        totalRecruiters,
        totalCompanies,
        totalJobs,
        publishedJobs,
        totalApplications,
      },
      applicationsByStatus: statusCounts,
      recentAuditLogs: recentAuditLogs.map((log) => ({
        id: log.id,
        action: log.action,
        entityType: log.entityType,
        entityId: log.entityId,
        userEmail: log.user?.email || "System",
        userName: log.user?.name || "System",
        userRole: log.user?.role || "SYSTEM",
        details: log.details ? JSON.parse(log.details) : null,
        createdAt: log.createdAt,
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
