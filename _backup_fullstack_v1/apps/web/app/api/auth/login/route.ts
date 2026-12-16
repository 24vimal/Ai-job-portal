import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { LoginSchema } from "@/lib/validation/schemas";
import { verifyPassword, setSessionCookie } from "@/lib/auth/session";
import { jsonSuccess, jsonError, handleApiError } from "@/lib/api-response";
import { logAuditEvent } from "@/lib/services/audit";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const validated = LoginSchema.parse(body);

    const user = await prisma.user.findUnique({
      where: { email: validated.email.toLowerCase() },
    });

    if (!user) {
      return jsonError("UNAUTHORIZED", "Invalid email or password", 401);
    }

    if (user.status === "SUSPENDED") {
      return jsonError("FORBIDDEN", "Your account has been suspended. Please contact support.", 403);
    }

    const isValid = await verifyPassword(validated.password, user.passwordHash);
    if (!isValid) {
      return jsonError("UNAUTHORIZED", "Invalid email or password", 401);
    }

    await setSessionCookie({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role as "JOB_SEEKER" | "RECRUITER" | "ADMIN",
    });

    await logAuditEvent({
      userId: user.id,
      action: "USER_LOGIN",
      entityType: "USER",
      entityId: user.id,
    });

    return jsonSuccess(
      {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
      "Logged in successfully"
    );
  } catch (error) {
    return handleApiError(error);
  }
}
