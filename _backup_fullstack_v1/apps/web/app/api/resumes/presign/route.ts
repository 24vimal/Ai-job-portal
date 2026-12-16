import { NextRequest } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { jsonSuccess, jsonError, handleApiError } from "@/lib/api-response";

const ALLOWED_EXTENSIONS = [".pdf", ".docx"];
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

/**
 * POST /api/resumes/presign
 *
 * Generates a short-lived, narrowly-scoped S3 presigned PUT URL so the
 * browser can upload a resume directly to the private S3 bucket without
 * routing file bytes through the Next.js server.
 *
 * AWS integration: active when BEDROCK_AI_ENABLED=true and
 * AWS_S3_RESUME_BUCKET is set.
 *
 * Local fallback: returns { presignedUrl: null, localUpload: true }
 * which tells the client to POST to /api/resumes/upload instead.
 *
 * Request body:
 *   { fileName: string, fileSize: number, mimeType: string }
 *
 * Response:
 *   {
 *     presignedUrl: string | null,   // S3 PUT URL (null when using local fallback)
 *     s3Key: string | null,           // S3 object key the client should PUT to
 *     localUpload: boolean,           // true when AWS is not configured
 *     expiresIn: number,              // seconds until URL expires
 *   }
 *
 * Security:
 *   - URL is valid for 5 minutes only.
 *   - Object key is scoped to the authenticated user's ID.
 *   - Never commits credentials or includes them in the response.
 */
export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth(["JOB_SEEKER"]);

    const body = await req.json();
    const { fileName, fileSize, mimeType } = body as {
      fileName: string;
      fileSize: number;
      mimeType: string;
    };

    if (!fileName || !fileSize || !mimeType) {
      return jsonError("BAD_REQUEST", "fileName, fileSize, and mimeType are required", 400);
    }

    if (fileSize > MAX_FILE_SIZE) {
      return jsonError("BAD_REQUEST", "File exceeds maximum size of 5MB", 400);
    }

    const ext = fileName.toLowerCase().slice(fileName.lastIndexOf("."));
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      return jsonError(
        "BAD_REQUEST",
        `File type not supported. Accepted: ${ALLOWED_EXTENSIONS.join(", ")}`,
        400
      );
    }

    const awsEnabled =
      process.env.BEDROCK_AI_ENABLED === "true" &&
      !!process.env.AWS_S3_RESUME_BUCKET;

    // ── AWS Path ─────────────────────────────────────────────────────────
    if (awsEnabled) {
      // Dynamic import — @aws-sdk/s3-request-presigner is only needed in AWS mode
      const { S3Client, PutObjectCommand } = await import("@aws-sdk/client-s3");
      const { getSignedUrl } = await import("@aws-sdk/s3-request-presigner");
      const crypto = await import("crypto");

      const safeId = crypto.randomUUID();
      const s3Key = `resumes/${user.id}/${safeId}${ext}`;
      const bucketName = process.env.AWS_S3_RESUME_BUCKET!;

      const s3 = new S3Client({ region: process.env.NEXT_PUBLIC_AWS_REGION || "us-east-1" });
      const command = new PutObjectCommand({
        Bucket: bucketName,
        Key: s3Key,
        ContentType: mimeType,
        ContentLength: fileSize,
        // Server-side KMS encryption — bucket policy enforces this
        ServerSideEncryption: "aws:kms",
        // Metadata: associate with user (never store resume text as metadata)
        Metadata: {
          "x-user-id": user.id,
          "x-original-name": Buffer.from(fileName).toString("base64"),
        },
      });

      const presignedUrl = await getSignedUrl(s3, command, { expiresIn: 300 });

      return jsonSuccess({
        presignedUrl,
        s3Key,
        s3Bucket: bucketName,
        localUpload: false,
        expiresIn: 300,
      });
    }

    // ── Local Fallback ────────────────────────────────────────────────────
    // Instructs the client to POST to /api/resumes/upload instead
    return jsonSuccess({
      presignedUrl: null,
      s3Key: null,
      s3Bucket: null,
      localUpload: true,
      expiresIn: 0,
      message: "AWS S3 not configured — use local upload endpoint /api/resumes/upload",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
