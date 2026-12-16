import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/session";
import { readResumeFile } from "@/lib/services/resume-storage";
import { handleApiError } from "@/lib/api-response";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id: resumeId } = await params;

    const resume = await prisma.resume.findUnique({
      where: { id: resumeId },
    });

    if (!resume) {
      return NextResponse.json({ success: false, error: { code: "NOT_FOUND", message: "Resume not found" } }, { status: 404 });
    }

    // Authorization check: Owner, Admin, or Recruiter who received an application with this resume
    let isAuthorized = user.id === resume.userId || user.role === "ADMIN";

    if (!isAuthorized && user.role === "RECRUITER") {
      const application = await prisma.application.findFirst({
        where: {
          resumeId: resume.id,
          job: { recruiterId: user.id },
        },
      });
      if (application) {
        isAuthorized = true;
      }
    }

    if (!isAuthorized) {
      return NextResponse.json({ success: false, error: { code: "FORBIDDEN", message: "Access denied to this resume" } }, { status: 403 });
    }

    try {
      const fileBuffer = await readResumeFile(resume.filePath);
      return new NextResponse(new Uint8Array(fileBuffer), {
        headers: {
          "Content-Type": resume.mimeType,
          "Content-Disposition": `attachment; filename="${resume.originalName}"`,
          "Content-Length": fileBuffer.length.toString(),
        },
      });
    } catch {
      return NextResponse.json({ success: false, error: { code: "FILE_NOT_FOUND", message: "Resume file could not be read from local storage" } }, { status: 404 });
    }
  } catch (error) {
    return handleApiError(error);
  }
}
