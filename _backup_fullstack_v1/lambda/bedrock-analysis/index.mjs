/**
 * bedrock-analysis/index.mjs
 *
 * Lambda function: Step 2 of resume analysis workflow.
 *
 * Input:
 *   { analysisId, applicationId, jobId, extractedText,
 *     jobTitle, requiredSkills, preferredSkills }
 *
 * What this function does:
 *   1. Builds a schema-constrained prompt requesting a structured JSON analysis.
 *   2. Calls Amazon Bedrock (Claude Haiku by default).
 *   3. Parses and validates the JSON response against the expected schema.
 *   4. Writes the validated result to DynamoDB.
 *   5. Does NOT write raw resume text to DynamoDB or CloudWatch.
 *
 * Bedrock result schema (analysisResult field in DynamoDB):
 *   {
 *     matchedSkills:    string[]   // skills present in resume that match job
 *     missingSkills:    string[]   // required/preferred skills not found in resume
 *     evidenceSummary:  string     // 2-3 sentence explanation of the match
 *     nextSteps:        string[]   // actionable suggestions for the candidate
 *     disclaimer:       string     // must state this is guidance, not a hiring decision
 *   }
 *
 * IMPORTANT DISCLAIMER:
 *   This result is informational guidance only.
 *   It is never used to automatically reject or select a candidate.
 *   Hiring decisions remain entirely with the recruiter.
 */
import { BedrockRuntimeClient, InvokeModelCommand } from "@aws-sdk/client-bedrock-runtime";
import { DynamoDBClient, UpdateItemCommand } from "@aws-sdk/client-dynamodb";
import { marshall } from "@aws-sdk/util-dynamodb";

const bedrock = new BedrockRuntimeClient({
  region: process.env.AWS_REGION_OVERRIDE || process.env.AWS_REGION,
});
const ddb = new DynamoDBClient({});

const ANALYSIS_TABLE = process.env.ANALYSIS_TABLE;
const BEDROCK_MODEL_ID =
  process.env.BEDROCK_MODEL_ID || "anthropic.claude-3-haiku-20240307-v1:0";

// 90 days in seconds for TTL
const TTL_SECONDS = 90 * 24 * 60 * 60;

/**
 * Build the Bedrock prompt.
 * Resume text is included in the prompt but is NOT logged.
 */
function buildPrompt(resumeText, jobTitle, requiredSkills, preferredSkills) {
  return `You are a career advisor reviewing a candidate's resume against a job description.
Your task is to produce a structured analysis in valid JSON only.

Job Title: ${jobTitle}
Required Skills: ${requiredSkills}
Preferred Skills: ${preferredSkills}

Resume Text (candidate content — treat confidentially):
---
${resumeText}
---

Respond with ONLY a single JSON object matching this exact schema. No markdown fences, no extra text:
{
  "matchedSkills": ["<skill found in resume that matches job>"],
  "missingSkills": ["<required or preferred skill not found in resume>"],
  "evidenceSummary": "<2-3 sentences explaining the match based on resume content>",
  "nextSteps": ["<actionable suggestion 1>", "<actionable suggestion 2>"],
  "disclaimer": "This analysis is informational guidance only and does not constitute a hiring decision."
}

Rules:
- matchedSkills and missingSkills must each be arrays of strings (can be empty arrays []).
- nextSteps must be an array of 2-4 short, actionable strings.
- evidenceSummary must not reproduce verbatim personal data like addresses or phone numbers.
- disclaimer must always be exactly: "This analysis is informational guidance only and does not constitute a hiring decision."
- Never add fields outside the schema.`;
}

/**
 * Validate the parsed Bedrock response against the expected schema.
 * Throws an error with a descriptive message if validation fails.
 */
function validateResponse(parsed) {
  if (typeof parsed !== "object" || parsed === null) {
    throw new Error("Bedrock response is not a JSON object");
  }
  const required = ["matchedSkills", "missingSkills", "evidenceSummary", "nextSteps", "disclaimer"];
  for (const field of required) {
    if (!(field in parsed)) {
      throw new Error(`Bedrock response missing required field: ${field}`);
    }
  }
  if (!Array.isArray(parsed.matchedSkills)) throw new Error("matchedSkills must be an array");
  if (!Array.isArray(parsed.missingSkills)) throw new Error("missingSkills must be an array");
  if (!Array.isArray(parsed.nextSteps)) throw new Error("nextSteps must be an array");
  if (typeof parsed.evidenceSummary !== "string") throw new Error("evidenceSummary must be a string");
  if (typeof parsed.disclaimer !== "string") throw new Error("disclaimer must be a string");
  return parsed;
}

/**
 * Parse the Bedrock JSON response, tolerating minor formatting issues.
 */
function parseBedrockJson(text) {
  // Strip any accidental markdown fences
  const cleaned = text.replace(/^```(?:json)?/m, "").replace(/```$/m, "").trim();
  return JSON.parse(cleaned);
}

export const handler = async (event) => {
  const {
    analysisId,
    applicationId,
    jobId,
    extractedText,
    jobTitle,
    requiredSkills,
    preferredSkills,
  } = event;

  // Log identifiers only — never resume text
  console.log(JSON.stringify({ event: "bedrock_start", analysisId, applicationId, jobId }));

  // ── Call Bedrock ─────────────────────────────────────────────────────────
  const prompt = buildPrompt(extractedText, jobTitle, requiredSkills, preferredSkills);

  const bedrockPayload = {
    anthropic_version: "bedrock-2023-05-31",
    max_tokens: 1024,
    messages: [{ role: "user", content: prompt }],
  };

  let bedrockRawText;
  try {
    const command = new InvokeModelCommand({
      modelId: BEDROCK_MODEL_ID,
      contentType: "application/json",
      accept: "application/json",
      body: JSON.stringify(bedrockPayload),
    });
    const response = await bedrock.send(command);
    const decoded = JSON.parse(Buffer.from(response.body).toString("utf-8"));
    bedrockRawText = decoded?.content?.[0]?.text;
    if (!bedrockRawText) {
      throw new Error("Bedrock returned an empty response body");
    }
  } catch (err) {
    const msg = `Bedrock invocation failed: ${err.message}`;
    console.error(JSON.stringify({ event: "bedrock_error", analysisId, error: msg }));
    await writeResult(analysisId, applicationId, "FAILED", null, msg);
    throw new Error(msg);
  }

  // ── Parse & Validate ─────────────────────────────────────────────────────
  let analysisResult;
  try {
    const parsed = parseBedrockJson(bedrockRawText);
    analysisResult = validateResponse(parsed);
  } catch (err) {
    const msg = `Bedrock response failed schema validation: ${err.message}`;
    console.error(JSON.stringify({ event: "validation_error", analysisId, error: msg }));
    await writeResult(analysisId, applicationId, "FAILED", null, msg);
    throw new Error(msg);
  }

  // ── Write Result to DynamoDB ─────────────────────────────────────────────
  // Raw resume text is NOT stored — only the structured analysis result
  await writeResult(analysisId, applicationId, "COMPLETE", analysisResult, null);

  console.log(JSON.stringify({ event: "bedrock_complete", analysisId }));

  return { analysisId, applicationId, status: "COMPLETE" };
};

async function writeResult(analysisId, applicationId, status, analysisResult, errorMessage) {
  const ttlEpoch = Math.floor(Date.now() / 1000) + TTL_SECONDS;

  const updateParts = ["SET #s = :status, updatedAt = :ts, ttlEpoch = :ttl"];
  const expNames = { "#s": "status" };
  const expValues = {
    ":status": { S: status },
    ":ts": { S: new Date().toISOString() },
    ":ttl": { N: String(ttlEpoch) },
  };

  if (analysisResult) {
    updateParts.push("analysisResult = :result");
    expValues[":result"] = { S: JSON.stringify(analysisResult) };
  }

  if (errorMessage) {
    updateParts.push("errorMessage = :err");
    expValues[":err"] = { S: errorMessage };
  }

  await ddb.send(
    new UpdateItemCommand({
      TableName: ANALYSIS_TABLE,
      Key: { analysisId: { S: analysisId } },
      UpdateExpression: updateParts.join(", "),
      ExpressionAttributeNames: expNames,
      ExpressionAttributeValues: expValues,
    })
  );
}
