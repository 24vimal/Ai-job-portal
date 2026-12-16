import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { setSessionCookie } from "@/lib/auth/session";
import { jsonSuccess, jsonError, handleApiError } from "@/lib/api-response";
import { logAuditEvent } from "@/lib/services/audit";

const DEV_EMAILS: Record<string, string> = {
  JOB_SEEKER: "alex@example.com",
  RECRUITER: "priya@vercel.com",
  ADMIN: "admin@hirable.com",
};

export async function POST(req: NextRequest) {
  try {
    const { role } = await req.json();

    if (!role || !DEV_EMAILS[role]) {
      return jsonError("INVALID_INPUT", "Valid role required (JOB_SEEKER, RECRUITER, ADMIN)", 400);
    }

    const email = DEV_EMAILS[role];
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      return jsonError("NOT_FOUND", `Dev user for role ${role} not found in database. Please run npm run db:seed.`, 404);
    }

    await setSessionCookie({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role as "JOB_SEEKER" | "RECRUITER" | "ADMIN",
    });

    await logAuditEvent({
      userId: user.id,
      action: "DEV_LOGIN",
      entityType: "USER",
      entityId: user.id,
      details: { role: user.role, email: user.email },
    });

    return jsonSuccess(
      {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
      `Authenticated as ${role} (Development Mode)`
    );
  } catch (error) {
    return handleApiError(error);
  }
}
