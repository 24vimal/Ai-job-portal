import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUser, requireAuth } from "@/lib/auth/session";
import { CreateJobSchema } from "@/lib/validation/schemas";
import { jsonSuccess, jsonError, handleApiError } from "@/lib/api-response";
import { logAuditEvent } from "@/lib/services/audit";
import { calculateAiMatchScore } from "@/lib/services/ai-matching";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const query = searchParams.get("query") || "";
    const location = searchParams.get("location") || "";
    const workMode = searchParams.get("workMode") || "";
    const employmentType = searchParams.get("employmentType") || "";
    const minSalary = searchParams.get("minSalary") ? parseInt(searchParams.get("minSalary")!) : undefined;
    const recruiterOnly = searchParams.get("recruiterOnly") === "true";
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "20");
    const skip = (page - 1) * limit;

    const session = await getSessionUser();

    // If recruiter requests their own jobs
    if (recruiterOnly && session && session.role === "RECRUITER") {
      const [jobs, total] = await Promise.all([
        prisma.job.findMany({
          where: { recruiterId: session.userId },
          include: {
            company: true,
            _count: { select: { applications: true } },
          },
          orderBy: { createdAt: "desc" },
          skip,
          take: limit,
        }),
        prisma.job.count({ where: { recruiterId: session.userId } }),
      ]);

      const formatted = jobs.map((j) => ({
        ...j,
        requiredSkills: JSON.parse(j.requiredSkills || "[]"),
        preferredSkills: JSON.parse(j.preferredSkills || "[]"),
        applicantCount: j._count.applications,
      }));

      return jsonSuccess({
        jobs: formatted,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      });
    }

    // Public / seeker search: only PUBLISHED jobs
    const whereClause: Record<string, unknown> = {
      status: "PUBLISHED",
    };

    if (workMode && workMode !== "ALL") {
      whereClause.workMode = workMode;
    }
    if (employmentType && employmentType !== "ALL") {
      whereClause.employmentType = employmentType;
    }
    if (minSalary) {
      whereClause.salaryMax = { gte: minSalary };
    }

    let allJobs = await prisma.job.findMany({
      where: whereClause,
      include: {
        company: true,
        _count: { select: { applications: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    // Client/In-memory filtering for query and location
    if (query) {
      const q = query.toLowerCase();
      allJobs = allJobs.filter((j) =>
        j.title.toLowerCase().includes(q) ||
        j.description.toLowerCase().includes(q) ||
        j.company.name.toLowerCase().includes(q) ||
        j.requiredSkills.toLowerCase().includes(q)
      );
    }
    if (location) {
      const loc = location.toLowerCase();
      allJobs = allJobs.filter((j) => j.location.toLowerCase().includes(loc));
    }

    // If seeker is logged in, calculate AI match score for each job
    let candidateProfile: { skills?: string[]; experienceYears?: number; educationLevel?: string; location?: string } | null = null;
    let userSavedJobIds = new Set<string>();

    if (session && session.role === "JOB_SEEKER") {
      const user = await prisma.user.findUnique({
        where: { id: session.userId },
        include: {
          savedJobs: { select: { jobId: true } },
        },
      });
      if (user) {
        userSavedJobIds = new Set(user.savedJobs.map((s) => s.jobId));
        candidateProfile = {
          skills: user.skills ? JSON.parse(user.skills) : [],
          experienceYears: 4,
          educationLevel: "Bachelor's Degree",
          location: user.location || undefined,
        };
      }
    }

    const total = allJobs.length;
    const paginatedJobs = allJobs.slice(skip, skip + limit);

    const formattedJobs = paginatedJobs.map((j) => {
      const reqSkills = JSON.parse(j.requiredSkills || "[]");
      const prefSkills = JSON.parse(j.preferredSkills || "[]");
      let aiMatch = null;

      if (candidateProfile) {
        aiMatch = calculateAiMatchScore(candidateProfile, {
          requiredSkills: reqSkills,
          preferredSkills: prefSkills,
          experienceYears: j.experienceYears,
          educationLevel: j.educationLevel,
          location: j.location,
          workMode: j.workMode,
        });
      }

      return {
        ...j,
        requiredSkills: reqSkills,
        preferredSkills: prefSkills,
        applicantCount: j._count.applications,
        isSaved: userSavedJobIds.has(j.id),
        aiMatch: aiMatch ? {
          score: aiMatch.totalScore,
          matchedSkills: aiMatch.matchedRequiredSkills,
          missingSkills: aiMatch.missingRequiredSkills,
          explanation: aiMatch.explanation,
        } : null,
      };
    });

    return jsonSuccess({
      jobs: formattedJobs,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth(["RECRUITER", "ADMIN"]);
    const body = await req.json();
    const validated = CreateJobSchema.parse(body);

    const company = await prisma.company.findUnique({
      where: { recruiterId: user.id },
    });

    if (!company) {
      return jsonError("BAD_REQUEST", "You must set up a company profile before posting a job", 400);
    }

    const job = await prisma.job.create({
      data: {
        title: validated.title,
        description: validated.description,
        companyId: company.id,
        recruiterId: user.id,
        location: validated.location,
        workMode: validated.workMode,
        employmentType: validated.employmentType,
        salaryMin: validated.salaryMin,
        salaryMax: validated.salaryMax,
        currency: validated.currency,
        experienceYears: validated.experienceYears,
        requiredSkills: JSON.stringify(validated.requiredSkills),
        preferredSkills: JSON.stringify(validated.preferredSkills || []),
        educationLevel: validated.educationLevel,
        deadline: validated.deadline ? new Date(validated.deadline) : null,
        status: validated.status,
      },
      include: { company: true },
    });

    await logAuditEvent({
      userId: user.id,
      action: "JOB_CREATED",
      entityType: "JOB",
      entityId: job.id,
      details: { title: job.title, company: company.name },
    });

    return jsonSuccess(
      {
        ...job,
        requiredSkills: JSON.parse(job.requiredSkills),
        preferredSkills: JSON.parse(job.preferredSkills),
      },
      "Job posted successfully",
      201
    );
  } catch (error) {
    return handleApiError(error);
  }
}
