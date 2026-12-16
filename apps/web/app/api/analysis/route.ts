import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/session";
import { jsonSuccess, jsonError, handleApiError } from "@/lib/api-response";
import { logAuditEvent } from "@/lib/services/audit";
import crypto from "crypto";

/**
 * POST /api/analysis
 *
 * Starts an asynchronous resume analysis for an application.
 *
 * When AWS is configured (BEDROCK_AI_ENABLED=true, AWS_STEP_FUNCTIONS_ARN set):
 *   - Starts a Step Functions execution with only identifiers and the S3 key.
 *   - Raw resume text is NOT sent in the workflow input.
 *   - Returns { analysisId, status: "QUEUED" }
 *
 * When AWS is not configured (local dev):
 *   - Returns { analysisId: null, status: "NOT_CONFIGURED", message: "..." }
 *   - Does NOT claim success for an operation that did not run.
 *
 * Request body:
 *   { applicationId: string, resumeS3Key?: string, resumeS3Bucket?: string }
 */
export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth(["JOB_SEEKER"]);

    const body = await req.json();
    const { applicationId, resumeS3Key, resumeS3Bucket } = body as {
      applicationId: string;
      resumeS3Key?: string;
      resumeS3Bucket?: string;
    };

    if (!applicationId) {
      return jsonError("BAD_REQUEST", "applicationId is required", 400);
    }

    // Verify the application belongs to this user
    const application = await prisma.application.findUnique({
      where: { id: applicationId },
      include: {
        job: {
          select: {
            id: true,
            title: true,
            requiredSkills: true,
            preferredSkills: true,
          },
        },
        applicant: { select: { id: true } },
      },
    });

    if (!application || application.applicantId !== user.id) {
      return jsonError("FORBIDDEN", "Application not found or access denied", 403);
    }

    const awsEnabled =
      process.env.BEDROCK_AI_ENABLED === "true" &&
      !!process.env.AWS_STEP_FUNCTIONS_ARN;

    if (!awsEnabled) {
      return jsonSuccess({
        analysisId: null,
        status: "NOT_CONFIGURED",
        message:
          "AWS Bedrock analysis is not configured in this environment. " +
          "Set BEDROCK_AI_ENABLED=true and AWS_STEP_FUNCTIONS_ARN to enable. " +
          "See docs/AWS-MANUAL-HANDOFF.md for setup instructions.",
      });
    }

    // ── Start Step Functions Execution ─────────────────────────────────
    const { SFNClient, StartExecutionCommand } = await import(
      "@aws-sdk/client-sfn"
    );

    const sfn = new SFNClient({
      region: process.env.NEXT_PUBLIC_AWS_REGION || "us-east-1",
    });

    const analysisId = crypto.randomUUID();
    const ttlEpoch = Math.floor(Date.now() / 1000) + 90 * 24 * 60 * 60; // 90 days

    // Only pass identifiers and S3 key — NOT resume text or personal data
    const input = {
      analysisId,
      applicationId,
      jobId: application.job.id,
      jobTitle: application.job.title,
      requiredSkills: application.job.requiredSkills,
      preferredSkills: application.job.preferredSkills,
      resumeS3Key: resumeS3Key ?? null,
      resumeS3Bucket: resumeS3Bucket ?? process.env.AWS_S3_RESUME_BUCKET ?? null,
      ttlEpoch,
    };

    await sfn.send(
      new StartExecutionCommand({
        stateMachineArn: process.env.AWS_STEP_FUNCTIONS_ARN,
        name: analysisId, // Execution name = analysisId for easy lookup
        input: JSON.stringify(input),
      })
    );

    await logAuditEvent({
      userId: user.id,
      action: "RESUME_ANALYSIS_STARTED",
      entityType: "APPLICATION",
      entityId: applicationId,
      details: { analysisId },
    });

    return jsonSuccess(
      { analysisId, status: "QUEUED" },
      "Resume analysis queued successfully",
      201
    );
  } catch (error) {
    return handleApiError(error);
  }
}

/**
 * GET /api/analysis?applicationId=<id>
 *
 * Returns the current analysis status and result for an application.
 *
 * Job seekers can only view their own analysis.
 * Recruiters can view analysis results for applications to their jobs.
 *
 * Status values: QUEUED | EXTRACTING | PROCESSING | COMPLETE | FAILED | NOT_CONFIGURED
 */
export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth();
    const { searchParams } = new URL(req.url);
    const applicationId = searchParams.get("applicationId");

    if (!applicationId) {
      return jsonError("BAD_REQUEST", "applicationId query parameter is required", 400);
    }

    // Verify access
    const application = await prisma.application.findUnique({
      where: { id: applicationId },
      include: { job: { select: { recruiterId: true } } },
    });

    if (!application) {
      return jsonError("NOT_FOUND", "Application not found", 404);
    }

    const isOwner = application.applicantId === user.id;
    const isRecruiter =
      user.role === "RECRUITER" && application.job.recruiterId === user.id;
    const isAdmin = user.role === "ADMIN";

    if (!isOwner && !isRecruiter && !isAdmin) {
      return jsonError("FORBIDDEN", "Access denied", 403);
    }

    const awsEnabled =
      process.env.BEDROCK_AI_ENABLED === "true" &&
      !!process.env.AWS_ANALYSIS_TABLE;

    if (!awsEnabled) {
      return jsonSuccess({
        applicationId,
        status: "NOT_CONFIGURED",
        analysisResult: null,
        message: "AWS Bedrock analysis is not configured in this environment.",
      });
    }

    // ── Query DynamoDB ──────────────────────────────────────────────────
    const { DynamoDBClient, QueryCommand } = await import(
      "@aws-sdk/client-dynamodb"
    );

    const ddb = new DynamoDBClient({
      region: process.env.NEXT_PUBLIC_AWS_REGION || "us-east-1",
    });

    const result = await ddb.send(
      new QueryCommand({
        TableName: process.env.AWS_ANALYSIS_TABLE,
        IndexName: "applicationId-index",
        KeyConditionExpression: "applicationId = :appId",
        ExpressionAttributeValues: {
          ":appId": { S: applicationId },
        },
        ScanIndexForward: false,
        Limit: 1,
      })
    );

    if (!result.Items || result.Items.length === 0) {
      return jsonSuccess({
        applicationId,
        status: "NOT_STARTED",
        analysisResult: null,
      });
    }

    const item = result.Items[0];
    const status = item.status?.S ?? "UNKNOWN";
    const errorMessage = item.errorMessage?.S ?? null;
    const completedAt = item.completedAt?.S ?? null;

    let analysisResult = null;
    if (status === "COMPLETE" && item.analysisResult?.S) {
      try {
        analysisResult = JSON.parse(item.analysisResult.S);
      } catch {
        analysisResult = null;
      }
    }

    return jsonSuccess({
      applicationId,
      analysisId: item.analysisId?.S ?? null,
      status,
      completedAt,
      errorMessage,
      // IMPORTANT: analysisResult is guidance only — not a hiring decision
      analysisResult,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
