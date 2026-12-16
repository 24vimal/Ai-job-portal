"""
AWS Lambda Worker 2 — Amazon Bedrock Match Analysis
Executes as the second step in AWS Step Functions workflow.
Calculates the deterministic 5-factor match score and queries Amazon Bedrock
through the model-neutral Converse API for structured explainable feedback.
Updates the DynamoDB Analysis Table with the final result.
"""

import os
import json
import time
from decimal import Decimal
try:
    import boto3
except ImportError:
    boto3 = None
from typing import Dict, Any

# Import deterministic matching engine
try:
    from matching_engine import calculate_match
except ImportError:
    from .matching_engine import calculate_match


def call_bedrock(model_id: str, resume_features: Dict[str, Any], job_data: Dict[str, Any]) -> Dict[str, Any]:
    """Invoke an Amazon Bedrock Converse-compatible model for structured feedback."""
    bedrock = boto3.client("bedrock-runtime")
    
    prompt = f"""You are an expert technical recruiter analyzing a job match.
Compare the Candidate Qualifications with the Job Posting below.
Respond ONLY with a valid JSON object matching the exact schema requested. Do not include markdown or backticks.

Candidate Qualifications:
- Skills: {', '.join(resume_features.get('skills', []))}
- Experience: {resume_features.get('experienceYears', 0)} years
- Education: {resume_features.get('education', 'N/A')}

Job Posting:
- Title: {job_data.get('title', 'Software Engineer')}
- Required Skills: {', '.join(job_data.get('requiredSkills', []))}
- Preferred Skills: {', '.join(job_data.get('preferredSkills', []))}
- Experience Level: {job_data.get('experienceLevel', 'Mid')}

JSON Output Schema:
{{
  "matchedSkills": ["string"],
  "missingSkills": ["string"],
  "recommendations": ["string"]
}}"""

    response = bedrock.converse(
        modelId=model_id,
        messages=[
            {"role": "user", "content": [{"text": prompt}]}
        ],
        inferenceConfig={"maxTokens": 512, "temperature": 0.2}
    )

    content = response.get("output", {}).get("message", {}).get("content", [])
    content_text = next((block["text"] for block in content if block.get("text")), "{}")
    
    # Clean potential markdown wrapping
    cleaned = content_text.strip()
    if cleaned.startswith("```json"):
        cleaned = cleaned[7:]
    if cleaned.startswith("```"):
        cleaned = cleaned[3:]
    if cleaned.endswith("```"):
        cleaned = cleaned[:-3]
        
    return json.loads(cleaned.strip())


def to_dynamodb_value(value: Any) -> Any:
    """Convert Python floats in nested results to DynamoDB-compatible Decimals."""
    if isinstance(value, float):
        return Decimal(str(value))
    if isinstance(value, dict):
        return {key: to_dynamodb_value(item) for key, item in value.items()}
    if isinstance(value, list):
        return [to_dynamodb_value(item) for item in value]
    if isinstance(value, tuple):
        return [to_dynamodb_value(item) for item in value]
    return value


def handler(event: Dict[str, Any], context: Any) -> Dict[str, Any]:
    """
    Step Functions Task 2 Handler.
    event = {
        "analysisId": "...",
        "jobId": "...",
        "applicationId": "...",
        "resumeFeatures": { ... },
        "jobData": { ... }
    }
    """
    analysis_id = event.get("analysisId", f"analysis-{int(time.time())}")
    job_id = event.get("jobId", "")
    application_id = event.get("applicationId", "")
    resume_features = event.get("resumeFeatures", {})
    job_data = event.get("jobData", {})
    
    print(f"Running Bedrock match analysis for analysisId: {analysis_id}")
    
    # 1. Compute authoritative deterministic 5-factor match score
    match_result = calculate_match(resume_features, job_data)
    
    # 2. Optionally enrich with Amazon Bedrock if enabled and configured
    bedrock_enabled = os.environ.get("BEDROCK_AI_ENABLED", "false").lower() == "true"
    model_id = os.environ.get("BEDROCK_MODEL_ID", "amazon.nova-micro-v1:0")
    ai_provider = "deterministic-engine"

    if bedrock_enabled:
        try:
            ai_data = call_bedrock(model_id, resume_features, job_data)
            if ai_data.get("recommendations"):
                match_result["recommendations"] = ai_data["recommendations"]
            if ai_data.get("matchedSkills"):
                match_result["matchedSkills"] = ai_data["matchedSkills"]
            if ai_data.get("missingSkills"):
                match_result["missingSkills"] = ai_data["missingSkills"]
            ai_provider = f"bedrock-{model_id}"
            print("Successfully enriched analysis with Amazon Bedrock.")
        except Exception as err:
            print(f"Bedrock invocation skipped or failed ({err}). Retaining deterministic explanation.")

    # 3. Save final result to Amazon DynamoDB
    table_name = os.environ.get("ANALYSIS_TABLE")
    now_epoch = int(time.time())
    ttl_epoch = now_epoch + (90 * 86400) # 90 days TTL
    
    record = {
        "analysisId": analysis_id,
        "userId": event.get("userId", ""),
        "jobId": job_id,
        "applicationId": application_id,
        "status": "COMPLETE",
        "progress": 100,
        "score": match_result["overallScore"],
        "breakdown": match_result["breakdown"],
        "matchedSkills": match_result["matchedSkills"],
        "missingSkills": match_result["missingSkills"],
        "recommendations": match_result["recommendations"],
        "aiProvider": ai_provider,
        "createdAt": now_epoch,
        "ttlEpoch": ttl_epoch
    }
    
    if table_name:
        dynamodb = boto3.resource("dynamodb")
        table = dynamodb.Table(table_name)
        table.put_item(Item=to_dynamodb_value(record))
        print(f"Saved analysis record {analysis_id} to DynamoDB {table_name}")

    return {
        "statusCode": 200,
        "analysisId": analysis_id,
        "result": record
    }
