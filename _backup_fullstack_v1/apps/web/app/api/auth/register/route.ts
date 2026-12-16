import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { RegisterSchema } from "@/lib/validation/schemas";
import { hashPassword, setSessionCookie } from "@/lib/auth/session";
import { jsonSuccess, jsonError, handleApiError } from "@/lib/api-response";
import { logAuditEvent } from "@/lib/services/audit";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const validated = RegisterSchema.parse(body);

    // Prevent admin registration from public endpoint
    if ((validated.role as string) === "ADMIN") {
      return jsonError("FORBIDDEN", "Admin accounts cannot be self-registered", 403);
    }

    const existingUser = await prisma.user.findUnique({
      where: { email: validated.email.toLowerCase() },
    });

    if (existingUser) {
      return jsonError("CONFLICT", "An account with this email already exists", 409);
    }

    const passwordHash = await hashPassword(validated.password);

    const user = await prisma.user.create({
      data: {
        email: validated.email.toLowerCase(),
        passwordHash,
        name: validated.name,
        role: validated.role,
        status: "ACTIVE",
        ...(validated.role === "RECRUITER" && validated.companyName
          ? {
              company: {
                create: {
                  name: validated.companyName,
                  description: `${validated.companyName} company profile`,
                },
              },
            }
          : {}),
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
      },
    });

    await setSessionCookie({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role as "JOB_SEEKER" | "RECRUITER" | "ADMIN",
    });

    await logAuditEvent({
      userId: user.id,
      action: "USER_REGISTERED",
      entityType: "USER",
      entityId: user.id,
      details: { role: user.role, email: user.email },
    });

    return jsonSuccess(user, "Account created successfully", 201);
  } catch (error) {
    return handleApiError(error);
  }
}
