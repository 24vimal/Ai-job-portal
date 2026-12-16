import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";

/**
 * GET /api/health
 *
 * Used by:
 *   - ALB target group health checks
 *   - ECS container HEALTHCHECK directive
 *   - Docker HEALTHCHECK in the Dockerfile
 *
 * Returns 200 when the app and database are reachable.
 * Returns 503 when the database is unreachable.
 */
export async function GET() {
  try {
    // Verify database connectivity with a lightweight query
    await prisma.$queryRaw`SELECT 1`;

    return NextResponse.json(
      {
        status: "healthy",
        timestamp: new Date().toISOString(),
        service: "ai-job-portal",
      },
      { status: 200 }
    );
  } catch (error) {
    return NextResponse.json(
      {
        status: "unhealthy",
        error: "Database connection failed",
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
