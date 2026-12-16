/**
 * extract-text/index.mjs
 *
 * Lambda function: Step 1 of resume analysis workflow.
 *
 * Input:
 *   { analysisId, applicationId, resumeS3Key, resumeS3Bucket }
 *
 * Output:
 *   { analysisId, applicationId, extractedText }
 *
 * Security notes:
 *   - extractedText is returned to Step Functions in-memory only.
 *   - Raw resume text is NEVER written to CloudWatch logs.
 *   - Only analysisId and status are logged.
 *
 * Supported formats:
 *   .pdf   — extracted with pdf-parse (text-based PDFs only)
 *   .docx  — extracted with mammoth
 *   .doc   — not supported; returns clear error (requires LibreOffice or Textract)
 *
 * This Lambda is deployed via CDK from the lambda/extract-text/ directory.
 * Dependencies are bundled at deploy time with esbuild or npm install.
 */
import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { DynamoDBClient, UpdateItemCommand } from "@aws-sdk/client-dynamodb";

const s3 = new S3Client({});
const ddb = new DynamoDBClient({});
const ANALYSIS_TABLE = process.env.ANALYSIS_TABLE;

/**
 * Stream an S3 object to a Buffer.
 */
async function s3ToBuffer(bucket, key) {
  const response = await s3.send(
    new GetObjectCommand({ Bucket: bucket, Key: key })
  );
  const chunks = [];
  for await (const chunk of response.Body) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

/**
 * Update DynamoDB status for this analysis.
 * Never writes resume text to DynamoDB.
 */
async function updateStatus(analysisId, status, errorMessage) {
  const updateExp = errorMessage
    ? "SET #s = :status, errorMessage = :err"
    : "SET #s = :status";
  const expValues = {
    ":status": { S: status },
    ...(errorMessage ? { ":err": { S: errorMessage } } : {}),
  };

  await ddb.send(
    new UpdateItemCommand({
      TableName: ANALYSIS_TABLE,
      Key: { analysisId: { S: analysisId } },
      UpdateExpression: updateExp,
      ExpressionAttributeNames: { "#s": "status" },
      ExpressionAttributeValues: expValues,
    })
  );
}

/**
 * Extract text from PDF buffer using pdf-parse.
 * pdf-parse is a text-layer extractor — scanned/image PDFs return empty text.
 */
async function extractPdf(buffer) {
  // Dynamic import — pdf-parse must be installed in the Lambda layer or package
  const pdfParse = (await import("pdf-parse/lib/pdf-parse.js")).default;
  const data = await pdfParse(buffer);
  const text = (data.text || "").trim();
  if (!text) {
    throw new Error(
      "PDF text extraction returned empty content. " +
      "Scanned/image PDFs are not supported. Please upload a text-based PDF."
    );
  }
  return text;
}

/**
 * Extract text from DOCX buffer using mammoth.
 */
async function extractDocx(buffer) {
  const mammoth = (await import("mammoth")).default;
  const result = await mammoth.extractRawText({ buffer });
  const text = (result.value || "").trim();
  if (!text) {
    throw new Error("DOCX extraction returned empty content.");
  }
  return text;
}

export const handler = async (event) => {
  const { analysisId, applicationId, resumeS3Key, resumeS3Bucket } = event;

  // Log IDs only — never the resume content
  console.log(JSON.stringify({ event: "extract_start", analysisId, applicationId }));

  await updateStatus(analysisId, "EXTRACTING");

  // Determine file type from the S3 key extension
  const ext = resumeS3Key.split(".").pop()?.toLowerCase();

  if (!["pdf", "docx"].includes(ext)) {
    const msg = `Unsupported file format: .${ext}. Supported: .pdf, .docx`;
    await updateStatus(analysisId, "FAILED", msg);
    throw new Error(msg);
  }

  // Download from S3
  let buffer;
  try {
    buffer = await s3ToBuffer(resumeS3Bucket, resumeS3Key);
  } catch (err) {
    const msg = `Failed to download resume from S3: ${err.message}`;
    await updateStatus(analysisId, "FAILED", msg);
    throw new Error(msg);
  }

  // Extract text based on format
  let extractedText;
  try {
    if (ext === "pdf") {
      extractedText = await extractPdf(buffer);
    } else {
      extractedText = await extractDocx(buffer);
    }
  } catch (err) {
    await updateStatus(analysisId, "FAILED", err.message);
    throw err;
  }

  // Truncate to 8000 chars before passing to Bedrock to stay within token limits
  // Do NOT log the extracted text
  const truncatedText =
    extractedText.length > 8000
      ? extractedText.slice(0, 8000) + "\n[...truncated for token limit]"
      : extractedText;

  console.log(JSON.stringify({
    event: "extract_complete",
    analysisId,
    charCount: truncatedText.length,
  }));

  return {
    analysisId,
    applicationId,
    // extractedText goes to Step Functions only — not to CloudWatch
    extractedText: truncatedText,
  };
};
