import { clearSessionCookie, getSessionUser } from "@/lib/auth/session";
import { jsonSuccess, handleApiError } from "@/lib/api-response";
import { logAuditEvent } from "@/lib/services/audit";

export async function POST() {
  try {
    const user = await getSessionUser();
    if (user) {
      await logAuditEvent({
        userId: user.userId,
        action: "USER_LOGOUT",
        entityType: "USER",
        entityId: user.userId,
      });
    }

    await clearSessionCookie();
    return jsonSuccess(null, "Logged out successfully");
  } catch (error) {
    return handleApiError(error);
  }
}
