import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/session";
import { saveUploadedResume } from "@/lib/services/resume-storage";
import { jsonSuccess, jsonError, handleApiError } from "@/lib/api-response";
import { logAuditEvent } from "@/lib/services/audit";

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth(["JOB_SEEKER"]);

    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return jsonError("BAD_REQUEST", "No resume file provided", 400);
    }

    // Save to private local storage directory & perform deterministic parsing
    const saved = await saveUploadedResume(file, user.id);

    const resumeRecord = await prisma.resume.create({
      data: {
        userId: user.id,
        fileName: saved.fileName,
        originalName: saved.originalName,
        mimeType: saved.mimeType,
        fileSize: saved.fileSize,
        filePath: saved.filePath,
        parsedSkills: JSON.stringify(saved.parsedSkills),
        parsedExperienceYears: saved.parsedExperienceYears,
        parsedEducation: saved.parsedEducation,
        parsedText: `Extracted from ${saved.originalName}`,
        parsingStatus: "PARSED",
      },
    });

    // Also update seeker's profile skills if empty
    const currentProfile = await prisma.user.findUnique({
      where: { id: user.id },
    });
    if (currentProfile && (!currentProfile.skills || currentProfile.skills === "[]")) {
      await prisma.user.update({
        where: { id: user.id },
        data: {
          skills: JSON.stringify(saved.parsedSkills),
        },
      });
    }

    await logAuditEvent({
      userId: user.id,
      action: "RESUME_UPLOADED",
      entityType: "RESUME",
      entityId: resumeRecord.id,
      details: { originalName: saved.originalName, fileSize: saved.fileSize },
    });

    return jsonSuccess(
      {
        ...resumeRecord,
        parsedSkills: saved.parsedSkills,
      },
      "Resume uploaded and processed locally",
      201
    );
  } catch (error) {
    return handleApiError(error);
  }
}
