import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/session";
import { ApplyJobSchema } from "@/lib/validation/schemas";
import { jsonSuccess, jsonError, handleApiError } from "@/lib/api-response";
import { calculateAiMatchScore } from "@/lib/services/ai-matching";
import { logAuditEvent } from "@/lib/services/audit";

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth();
    const { searchParams } = new URL(req.url);
    const jobId = searchParams.get("jobId");
    const status = searchParams.get("status");

    // 1. Job Seeker view: their own applications
    if (user.role === "JOB_SEEKER") {
      const applications = await prisma.application.findMany({
        where: {
          applicantId: user.id,
          ...(status ? { status } : {}),
        },
        include: {
          job: {
            include: { company: true },
          },
          history: {
            orderBy: { createdAt: "desc" },
            include: {
              changedBy: { select: { id: true, name: true, role: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      });

      const formatted = applications.map((app) => ({
        ...app,
        matchBreakdown: app.matchBreakdown ? JSON.parse(app.matchBreakdown) : null,
        job: {
          ...app.job,
          requiredSkills: JSON.parse(app.job.requiredSkills || "[]"),
          preferredSkills: JSON.parse(app.job.preferredSkills || "[]"),
        },
      }));

      return jsonSuccess(formatted);
    }

    // 2. Recruiter view: applicants for jobs owned by this recruiter
    if (user.role === "RECRUITER" || user.role === "ADMIN") {
      const whereClause: Record<string, unknown> = {};

      if (user.role === "RECRUITER") {
        whereClause.job = { recruiterId: user.id };
      }
      if (jobId) {
        whereClause.jobId = jobId;
      }
      if (status && status !== "ALL") {
        whereClause.status = status;
      }

      const applications = await prisma.application.findMany({
        where: whereClause,
        include: {
          applicant: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
              location: true,
              headline: true,
              skills: true,
              experience: true,
              education: true,
              linkedinUrl: true,
              githubUrl: true,
              portfolioUrl: true,
            },
          },
          job: {
            include: { company: true },
          },
          history: {
            orderBy: { createdAt: "desc" },
            include: {
              changedBy: { select: { id: true, name: true, role: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      });

      const formatted = applications.map((app) => ({
        ...app,
        matchBreakdown: app.matchBreakdown ? JSON.parse(app.matchBreakdown) : null,
        applicant: {
          ...app.applicant,
          skills: app.applicant.skills ? JSON.parse(app.applicant.skills) : [],
          experience: app.applicant.experience ? JSON.parse(app.applicant.experience) : [],
          education: app.applicant.education ? JSON.parse(app.applicant.education) : [],
        },
        job: {
          ...app.job,
          requiredSkills: JSON.parse(app.job.requiredSkills || "[]"),
          preferredSkills: JSON.parse(app.job.preferredSkills || "[]"),
        },
      }));

      return jsonSuccess(formatted);
    }

    return jsonSuccess([]);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth(["JOB_SEEKER"]);
    const body = await req.json();
    const validated = ApplyJobSchema.parse(body);

    const job = await prisma.job.findUnique({
      where: { id: validated.jobId },
      include: { company: true },
    });

    if (!job || job.status !== "PUBLISHED") {
      return jsonError("BAD_REQUEST", "Job is not accepting applications", 400);
    }

    // Prevent duplicate applications
    const existing = await prisma.application.findUnique({
      where: {
        jobId_applicantId: {
          jobId: validated.jobId,
          applicantId: user.id,
        },
      },
    });

    if (existing) {
      return jsonError("CONFLICT", "You have already applied to this position", 409);
    }

    // Get seeker profile for AI match calculation
    const seeker = await prisma.user.findUnique({
      where: { id: user.id },
      include: {
        resumes: { orderBy: { createdAt: "desc" }, take: 1 },
      },
    });

    const seekerSkills = seeker?.skills ? JSON.parse(seeker.skills) : [];
    const jobReqSkills = JSON.parse(job.requiredSkills || "[]");
    const jobPrefSkills = JSON.parse(job.preferredSkills || "[]");

    const match = calculateAiMatchScore(
      {
        skills: seekerSkills,
        experienceYears: 4,
        educationLevel: "Bachelor's Degree",
        location: seeker?.location || undefined,
      },
      {
        requiredSkills: jobReqSkills,
        preferredSkills: jobPrefSkills,
        experienceYears: job.experienceYears,
        educationLevel: job.educationLevel,
        location: job.location,
        workMode: job.workMode,
      }
    );

    const resumeId = validated.resumeId || seeker?.resumes[0]?.id || null;

    const application = await prisma.application.create({
      data: {
        jobId: validated.jobId,
        applicantId: user.id,
        resumeId,
        coverLetter: validated.coverLetter,
        status: "APPLIED",
        aiMatchScore: match.totalScore,
        matchBreakdown: JSON.stringify(match),
      },
    });

    // Create history entry
    await prisma.applicationStatusHistory.create({
      data: {
        applicationId: application.id,
        status: "APPLIED",
        notes: "Application submitted by candidate",
        changedById: user.id,
      },
    });

    // Create in-app notification for recruiter
    await prisma.notification.create({
      data: {
        userId: job.recruiterId,
        title: "New Job Applicant",
        message: `${user.name} applied for "${job.title}" (Match Score: ${match.totalScore}%)`,
        link: "/applicants",
        type: "APPLICATION_UPDATE",
      },
    });

    await logAuditEvent({
      userId: user.id,
      action: "JOB_APPLICATION_SUBMITTED",
      entityType: "APPLICATION",
      entityId: application.id,
      details: { jobId: job.id, matchScore: match.totalScore },
    });

    return jsonSuccess(
      {
        ...application,
        matchBreakdown: match,
      },
      "Application submitted successfully",
      201
    );
  } catch (error) {
    return handleApiError(error);
  }
}
