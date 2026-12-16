"""
Amazon API Gateway Main Lambda Handler
Handles REST / HTTP API routes for the serverless AI Job Portal.

Routes:
  - GET  /api/health
  - GET  /api/jobs
  - POST /api/jobs
  - GET  /api/jobs/{id}
  - POST /api/resumes/presign
  - POST /api/applications
  - GET  /api/applications
  - GET  /api/recruiter/applications
  - GET  /api/recruiter/applications/{applicationId}/resume
  - POST /api/analysis
  - GET  /api/analysis/{id}
"""

import os
import json
import time
import uuid
from decimal import Decimal
try:
    import boto3
    from botocore.config import Config
    from boto3.dynamodb.types import TypeDeserializer
except ImportError:
    boto3 = None
    Config = None
    TypeDeserializer = None
from typing import Dict, Any, List

try:
    from matching_engine import calculate_match
except ImportError:
    from .matching_engine import calculate_match

# Sample seed jobs for cold-start or local fallback
DEFAULT_SAMPLE_JOBS = [
    {
        "id": "job-101",
        "title": "Senior Cloud Infrastructure Engineer",
        "company": "CloudScale Systems",
        "location": "Remote, US",
        "workMode": "remote",
        "experienceLevel": "Senior",
        "minExperienceYears": 5,
        "salaryRange": "$145,000 - $175,000",
        "requiredSkills": ["AWS", "Python", "Terraform", "DynamoDB", "Step Functions"],
        "preferredSkills": ["Docker", "Bedrock", "CloudFront"],
        "educationRequired": "bachelor",
        "description": "Design and automate enterprise serverless cloud architectures using AWS CDK, Lambda, and Step Functions.",
        "postedAt": "2026-10-01"
    },
    {
        "id": "job-102",
        "title": "Full-Stack Serverless Developer",
        "company": "NextWave AI",
        "location": "San Francisco, CA",
        "workMode": "hybrid",
        "experienceLevel": "Mid",
        "minExperienceYears": 3,
        "salaryRange": "$120,000 - $145,000",
        "requiredSkills": ["Python", "JavaScript", "REST", "AWS", "SQL"],
        "preferredSkills": ["FastAPI", "React", "GraphQL"],
        "educationRequired": "bachelor",
        "description": "Build responsive web applications and integrate AI workflows with Amazon Bedrock.",
        "postedAt": "2026-10-03"
    },
    {
        "id": "job-103",
        "title": "Junior AI / ML Software Engineer",
        "company": "Hirable Labs",
        "location": "New York, NY",
        "workMode": "onsite",
        "experienceLevel": "Junior",
        "minExperienceYears": 1,
        "salaryRange": "$95,000 - $115,000",
        "requiredSkills": ["Python", "Git", "SQL", "HTML"],
        "preferredSkills": ["AWS", "Bedrock", "TypeScript"],
        "educationRequired": "bachelor",
        "description": "Develop and test deterministic candidate-to-job matching algorithms and evaluation pipelines.",
        "postedAt": "2026-10-05"
    }
]


def make_response(status_code: int, body_data: Any) -> Dict[str, Any]:
    """Helper to return API Gateway format with CORS headers."""
    return {
        "statusCode": status_code,
        "headers": {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type,Authorization,X-Requested-With"
        },
        "body": json.dumps(body_data, default=dynamodb_value_to_json)
    }


def dynamodb_value_to_json(value: Any):
    """Convert DynamoDB Decimal values into JSON numbers."""
    if isinstance(value, Decimal):
        return int(value) if value % 1 == 0 else float(value)
    raise TypeError(f"Object of type {type(value).__name__} is not JSON serializable")


def is_local_development() -> bool:
    """Enable mock behavior only outside the AWS Lambda runtime."""
    return not os.environ.get("AWS_LAMBDA_FUNCTION_NAME")


def get_user_context(event: Dict[str, Any]) -> Dict[str, Any]:
    """Read identity from API Gateway JWT claims; permit fake headers only locally."""
    authorizer = event.get("requestContext", {}).get("authorizer", {})
    jwt = authorizer.get("jwt", {}) or {}
    claims = jwt.get("claims", {}) or authorizer.get("claims", {}) or {}
    
    if claims:
        groups = claims.get("cognito:groups", [])
        if isinstance(groups, str):
            try:
                decoded_groups = json.loads(groups)
                groups = decoded_groups if isinstance(decoded_groups, list) else [str(decoded_groups)]
            except json.JSONDecodeError:
                groups = [group.strip().strip('[]"\'') for group in groups.split(",") if group.strip()]
        return {
            "userId": claims.get("sub", ""),
            "email": claims.get("email", ""),
            "role": "RECRUITER" if "Recruiter" in groups else "JOB_SEEKER"
        }

    if is_local_development():
        headers = {str(key).lower(): value for key, value in (event.get("headers", {}) or {}).items()}
        role = headers.get("x-user-role", "JOB_SEEKER")
        if role not in ("JOB_SEEKER", "RECRUITER"):
            role = "JOB_SEEKER"
        return {
            "userId": "local-user-recruiter" if role == "RECRUITER" else "local-user-seeker",
            "email": headers.get("x-user-email", "alex@example.com"),
            "role": role
        }

    raise PermissionError("A valid Cognito JWT is required.")


def require_user(event: Dict[str, Any], expected_role: str = None):
    """Return (user, error_response), enforcing identity and optional group role."""
    try:
        user = get_user_context(event)
    except PermissionError:
        return None, make_response(401, {"success": False, "error": "Sign in is required."})

    if not user.get("userId"):
        return None, make_response(401, {"success": False, "error": "The sign-in token is missing a user ID."})

    if expected_role and user["role"] != expected_role:
        return None, make_response(403, {"success": False, "error": f"This action requires the {expected_role.replace('_', ' ').title()} role."})

    return user, None


def parse_body(event: Dict[str, Any]) -> Dict[str, Any]:
    """Decode an API Gateway JSON body and reject malformed or non-object JSON."""
    body = event.get("body") or "{}"
    if isinstance(body, dict):
        return body
    parsed = json.loads(body)
    if not isinstance(parsed, dict):
        raise ValueError("Request body must be a JSON object.")
    return parsed


def handle_get_jobs(event: Dict[str, Any]) -> Dict[str, Any]:
    """List jobs from DynamoDB or default sample jobs."""
    table_name = os.environ.get("JOBS_TABLE")
    if table_name and not is_local_development():
        try:
            dynamodb = boto3.resource("dynamodb")
            table = dynamodb.Table(table_name)
            response = table.scan()
            items = response.get("Items", [])
            if items:
                return make_response(200, {"success": True, "jobs": items})
            return make_response(200, {"success": True, "jobs": []})
        except Exception as err:
            print(f"DynamoDB scan error: {err}")
            if not is_local_development():
                return make_response(500, {"success": False, "error": "Jobs could not be loaded."})

    if is_local_development():
        return make_response(200, {"success": True, "jobs": DEFAULT_SAMPLE_JOBS})
    return make_response(500, {"success": False, "error": "The jobs table is not configured."})


def handle_post_jobs(event: Dict[str, Any]) -> Dict[str, Any]:
    """Create a new job posting (Recruiter role)."""
    user, error = require_user(event, "RECRUITER")
    if error:
        return error
    body = parse_body(event)
    
    job_id = f"job-{uuid.uuid4().hex[:8]}"
    job_item = {
        "id": job_id,
        "title": body.get("title", "New Position"),
        "company": body.get("company", "Company"),
        "location": body.get("location", "Remote"),
        "workMode": body.get("workMode", "remote"),
        "experienceLevel": body.get("experienceLevel", "Mid"),
        "minExperienceYears": int(body.get("minExperienceYears", 2)),
        "salaryRange": body.get("salaryRange", "$100,000 - $130,000"),
        "requiredSkills": body.get("requiredSkills", ["Python"]),
        "preferredSkills": body.get("preferredSkills", []),
        "educationRequired": body.get("educationRequired", "bachelor"),
        "description": body.get("description", ""),
        "recruiterId": user["userId"],
        "postedAt": time.strftime("%Y-%m-%d")
    }
    
    table_name = os.environ.get("JOBS_TABLE")
    if table_name and not is_local_development():
        try:
            dynamodb = boto3.resource("dynamodb")
            table = dynamodb.Table(table_name)
            table.put_item(Item=job_item)
        except Exception as err:
            print(f"DynamoDB put error: {err}")
            return make_response(500, {"success": False, "error": "The job could not be saved."})
    elif not is_local_development():
        return make_response(500, {"success": False, "error": "The jobs table is not configured."})
            
    return make_response(201, {"success": True, "job": job_item})


def handle_presign_resume(event: Dict[str, Any]) -> Dict[str, Any]:
    """
    Generate short-lived S3 Presigned PUT URL.
    Ensures resumes are uploaded directly from browser to private S3 bucket.
    """
    user, error = require_user(event, "JOB_SEEKER")
    if error:
        return error
    body = parse_body(event)
    
    file_name = body.get("fileName", "resume.pdf")
    file_ext = os.path.splitext(file_name)[1].lower()
    
    if file_ext not in [".pdf", ".docx", ".txt"]:
        return make_response(400, {"success": False, "error": "Only PDF, DOCX, and TXT files allowed."})
        
    s3_key = f"resumes/{user['userId']}/{uuid.uuid4().hex}{file_ext}"
    bucket_name = os.environ.get("RESUME_BUCKET_NAME")
    if not bucket_name and not is_local_development():
        return make_response(500, {"success": False, "error": "The resume bucket is not configured."})
    bucket_name = bucket_name or "ai-job-portal-resumes-local"
    
    if is_local_development():
        presigned_url = f"/api/mock-s3-upload?key={s3_key}"
    else:
        try:
            if boto3 is None:
                raise RuntimeError("boto3 is unavailable in this Lambda package")
            # S3 still generates Signature V2 presigned URLs by default in
            # us-east-1 for backwards compatibility. The resume bucket uses
            # SSE-KMS, which requires SigV4 for PutObject requests.
            s3 = boto3.client(
                "s3",
                region_name=os.environ.get("AWS_REGION", "us-east-1"),
                config=Config(
                    signature_version="s3v4",
                    s3={"addressing_style": "virtual"}
                )
            )
            presigned_url = s3.generate_presigned_url(
                "put_object",
                Params={
                    "Bucket": bucket_name,
                    "Key": s3_key,
                    "ContentType": body.get("contentType", "application/pdf")
                },
                ExpiresIn=300 # 5 minutes expiry
            )
        except Exception as err:
            print(f"S3 presigning failed: {err}")
            return make_response(500, {"success": False, "error": "A resume upload URL could not be created."})

    return make_response(200, {
        "success": True,
        "uploadUrl": presigned_url,
        "s3Bucket": bucket_name,
        "s3Key": s3_key,
        "expiresInSeconds": 300
    })


def handle_post_applications(event: Dict[str, Any]) -> Dict[str, Any]:
    """Submit job application."""
    user, error = require_user(event, "JOB_SEEKER")
    if error:
        return error
    body = parse_body(event)
    s3_key = body.get("s3Key", "")
    if not body.get("jobId"):
        return make_response(400, {"success": False, "error": "A job ID is required."})
    if not is_local_development() and not s3_key.startswith(f"resumes/{user['userId']}/"):
        return make_response(400, {"success": False, "error": "Upload your resume before applying."})

    jobs_table_name = os.environ.get("JOBS_TABLE")
    if not is_local_development():
        if not jobs_table_name:
            return make_response(500, {"success": False, "error": "The jobs table is not configured."})
        try:
            job_response = boto3.resource("dynamodb").Table(jobs_table_name).get_item(Key={"id": body["jobId"]})
        except Exception as err:
            print(f"DynamoDB application job lookup error: {err}")
            return make_response(500, {"success": False, "error": "The selected job could not be loaded."})
        if not job_response.get("Item"):
            return make_response(404, {"success": False, "error": "The selected job was not found."})

    table_name = os.environ.get("APPLICATIONS_TABLE")
    if table_name and not is_local_development():
        try:
            existing = query_candidate_applications(table_name, user["userId"], job_id=body["jobId"])
        except Exception as err:
            print(f"DynamoDB duplicate application check error: {err}")
            return make_response(500, {"success": False, "error": "Your existing applications could not be checked."})
        if existing:
            return make_response(409, {"success": False, "error": "You have already applied for this job."})
    
    app_id = f"app-{uuid.uuid4().hex[:8]}"
    application_item = {
        "applicationId": app_id,
        "jobId": body.get("jobId"),
        "applicantId": user["userId"],
        "applicantEmail": user["email"],
        "applicantName": body.get("applicantName", "Alex Rivera"),
        "s3ResumeKey": s3_key,
        "status": "SUBMITTED",
        "createdAt": int(time.time())
    }
    
    if table_name and not is_local_development():
        try:
            dynamodb = boto3.resource("dynamodb")
            table = dynamodb.Table(table_name)
            table.put_item(Item=application_item)
        except Exception as err:
            print(f"DynamoDB put application error: {err}")
            return make_response(500, {"success": False, "error": "The application could not be saved."})
    elif not is_local_development():
        return make_response(500, {"success": False, "error": "The applications table is not configured."})
            
    return make_response(201, {"success": True, "application": application_item})


def query_candidate_applications(table_name: str, user_id: str, job_id: str = None) -> List[Dict[str, Any]]:
    """Read all applications for one candidate through the applicant GSI."""
    table = boto3.resource("dynamodb").Table(table_name)
    paginator = table.meta.client.get_paginator("query")
    query_args = {
        "TableName": table_name,
        "IndexName": "ApplicantIdIndex",
        "KeyConditionExpression": "#applicant = :user_id",
        "ExpressionAttributeNames": {"#applicant": "applicantId"},
        "ExpressionAttributeValues": {":user_id": user_id}
    }
    if job_id:
        query_args["FilterExpression"] = "#job = :job_id"
        query_args["ExpressionAttributeNames"]["#job"] = "jobId"
        query_args["ExpressionAttributeValues"][":job_id"] = job_id
    return [item for page in paginator.paginate(**query_args) for item in page.get("Items", [])]


def handle_get_applications(event: Dict[str, Any]) -> Dict[str, Any]:
    """List the signed-in candidate's applications and aggregate their statuses."""
    user, error = require_user(event, "JOB_SEEKER")
    if error:
        return error

    table_name = os.environ.get("APPLICATIONS_TABLE")
    if not table_name:
        return make_response(500, {"success": False, "error": "The applications table is not configured."})

    try:
        records = query_candidate_applications(table_name, user["userId"])
    except Exception as err:
        print(f"DynamoDB get candidate applications error: {err}")
        return make_response(500, {"success": False, "error": "Your applications could not be loaded."})

    records.sort(key=lambda item: int(item.get("createdAt", 0)), reverse=True)
    safe_applications = [
        {
            "applicationId": item.get("applicationId", ""),
            "jobId": item.get("jobId", ""),
            "status": item.get("status", "SUBMITTED"),
            "createdAt": item.get("createdAt", 0)
        }
        for item in records
    ]

    stats = {"total": len(records), "awaitingResponse": 0, "interviews": 0, "offers": 0, "rejected": 0}
    awaiting_statuses = {"SUBMITTED", "PENDING", "IN_REVIEW", "REVIEWING", "UNDER_REVIEW"}
    interview_statuses = {"INTERVIEW", "INTERVIEWING", "INTERVIEW_SCHEDULED"}
    offer_statuses = {"OFFER", "OFFERED", "OFFER_ACCEPTED", "ACCEPTED"}
    for item in records:
        status = str(item.get("status", "SUBMITTED")).upper().replace("-", "_").replace(" ", "_")
        if status in awaiting_statuses:
            stats["awaitingResponse"] += 1
        elif status in interview_statuses:
            stats["interviews"] += 1
        elif status in offer_statuses:
            stats["offers"] += 1
        elif status in {"REJECTED", "DECLINED"}:
            stats["rejected"] += 1

    return make_response(200, {"success": True, "applications": safe_applications, "stats": stats})


def deserialize_dynamodb_item(item: Dict[str, Any]) -> Dict[str, Any]:
    """Convert a low-level DynamoDB item into ordinary Python values."""
    deserializer = TypeDeserializer()
    return {name: deserializer.deserialize(value) for name, value in item.items()}


def query_owned_recruiter_jobs(jobs_table_name: str, recruiter_id: str) -> List[Dict[str, Any]]:
    """Find only job postings created by the signed-in recruiter."""
    client = boto3.client("dynamodb")
    paginator = client.get_paginator("scan")
    jobs = []
    for page in paginator.paginate(
        TableName=jobs_table_name,
        FilterExpression="#recruiter = :recruiter_id",
        ExpressionAttributeNames={"#recruiter": "recruiterId"},
        ExpressionAttributeValues={":recruiter_id": {"S": recruiter_id}},
    ):
        jobs.extend(deserialize_dynamodb_item(item) for item in page.get("Items", []))
    return jobs


def query_applications_for_job(applications_table_name: str, job_id: str) -> List[Dict[str, Any]]:
    """Read applications for a job through the JobIdIndex GSI."""
    client = boto3.client("dynamodb")
    paginator = client.get_paginator("query")
    records = []
    for page in paginator.paginate(
        TableName=applications_table_name,
        IndexName="JobIdIndex",
        KeyConditionExpression="#job = :job_id",
        ExpressionAttributeNames={"#job": "jobId"},
        ExpressionAttributeValues={":job_id": {"S": job_id}},
    ):
        records.extend(deserialize_dynamodb_item(item) for item in page.get("Items", []))
    return records


def handle_get_recruiter_applications(event: Dict[str, Any]) -> Dict[str, Any]:
    """List applicants only for jobs owned by the signed-in recruiter."""
    user, error = require_user(event, "RECRUITER")
    if error:
        return error

    if is_local_development():
        return make_response(200, {"success": True, "jobs": [], "applications": []})

    jobs_table_name = os.environ.get("JOBS_TABLE")
    applications_table_name = os.environ.get("APPLICATIONS_TABLE")
    if not jobs_table_name or not applications_table_name:
        return make_response(500, {"success": False, "error": "Recruiter application storage is not configured."})

    try:
        owned_jobs = query_owned_recruiter_jobs(jobs_table_name, user["userId"])
        applications = []
        recruiter_jobs = []
        for job in owned_jobs:
            job_id = job.get("id")
            if not job_id:
                continue
            job_applications = query_applications_for_job(applications_table_name, job_id)
            recruiter_jobs.append({
                "id": job_id,
                "title": job.get("title", "Position"),
                "company": job.get("company", "Company"),
                "salaryRange": job.get("salaryRange", "Not specified"),
                "location": job.get("location", "Remote"),
                "postedAt": job.get("postedAt", ""),
                "applicantCount": len(job_applications),
            })
            for item in job_applications:
                applications.append({
                    "applicationId": item.get("applicationId", ""),
                    "jobId": job_id,
                    "jobTitle": job.get("title", "Position"),
                    "company": job.get("company", "Company"),
                    "salaryRange": job.get("salaryRange", "Not specified"),
                    "applicantName": item.get("applicantName", "Candidate"),
                    "applicantEmail": item.get("applicantEmail", ""),
                    "status": item.get("status", "SUBMITTED"),
                    "createdAt": item.get("createdAt", 0),
                })
    except Exception as err:
        print(f"DynamoDB get recruiter applications error: {err}")
        return make_response(500, {"success": False, "error": "Applicants for your jobs could not be loaded."})

    applications.sort(key=lambda item: int(item.get("createdAt", 0)), reverse=True)
    recruiter_jobs.sort(key=lambda item: str(item.get("postedAt", "")), reverse=True)
    return make_response(200, {"success": True, "jobs": recruiter_jobs, "applications": applications[:100]})


def handle_get_recruiter_resume(application_id: str, event: Dict[str, Any]) -> Dict[str, Any]:
    """Create a short-lived resume URL after checking recruiter ownership."""
    user, error = require_user(event, "RECRUITER")
    if error:
        return error
    if is_local_development():
        return make_response(404, {"success": False, "error": "Resume viewing requires the AWS deployment."})

    applications_table_name = os.environ.get("APPLICATIONS_TABLE")
    jobs_table_name = os.environ.get("JOBS_TABLE")
    bucket_name = os.environ.get("RESUME_BUCKET_NAME")
    if not applications_table_name or not jobs_table_name or not bucket_name:
        return make_response(500, {"success": False, "error": "Resume storage is not configured."})

    try:
        dynamodb = boto3.resource("dynamodb")
        application_response = dynamodb.Table(applications_table_name).get_item(
            Key={"applicationId": application_id}
        )
        application = application_response.get("Item")
        if not application:
            return make_response(404, {"success": False, "error": "Application not found."})

        job_response = dynamodb.Table(jobs_table_name).get_item(
            Key={"id": application.get("jobId", "")}
        )
        job = job_response.get("Item")
        if not job or job.get("recruiterId") != user["userId"]:
            return make_response(404, {"success": False, "error": "Application not found."})

        applicant_id = application.get("applicantId", "")
        s3_key = application.get("s3ResumeKey", "")
        if not applicant_id or not s3_key.startswith(f"resumes/{applicant_id}/"):
            return make_response(404, {"success": False, "error": "This application has no valid resume."})

        extension = os.path.splitext(s3_key)[1].lower()
        content_types = {
            ".pdf": "application/pdf",
            ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            ".txt": "text/plain; charset=utf-8",
        }
        content_type = content_types.get(extension)
        if not content_type:
            return make_response(404, {"success": False, "error": "This resume format is not supported."})

        s3 = boto3.client(
            "s3",
            region_name=os.environ.get("AWS_REGION", "us-east-1"),
            config=Config(signature_version="s3v4", s3={"addressing_style": "virtual"}),
        )
        view_url = s3.generate_presigned_url(
            "get_object",
            Params={
                "Bucket": bucket_name,
                "Key": s3_key,
                "ResponseContentDisposition": f'inline; filename="candidate-resume{extension}"',
                "ResponseContentType": content_type,
                "ResponseCacheControl": "private, no-store",
            },
            ExpiresIn=300,
        )
    except Exception as err:
        print(f"S3 resume view URL creation failed for application {application_id}: {err}")
        return make_response(500, {"success": False, "error": "The resume could not be opened."})

    return make_response(200, {"success": True, "viewUrl": view_url, "expiresInSeconds": 300})


def handle_start_analysis(event: Dict[str, Any]) -> Dict[str, Any]:
    """
    Start match analysis workflow.
    If Step Functions state machine ARN is set, triggers async workflow.
    Otherwise computes immediate match using deterministic 5-factor engine.
    """
    user, error = require_user(event, "JOB_SEEKER")
    if error:
        return error
    body = parse_body(event)
    job_id = body.get("jobId")
    s3_key = body.get("s3Key", "")
    if not job_id:
        return make_response(400, {"success": False, "error": "A job ID is required."})
    if not is_local_development() and not s3_key.startswith(f"resumes/{user['userId']}/"):
        return make_response(400, {"success": False, "error": "Upload your resume before requesting match analysis."})
    application_id = body.get("applicationId", "")
    candidate_profile = body.get("candidateProfile", {
        "skills": body.get("skills", ["Python", "AWS", "SQL"]),
        "experienceYears": body.get("experienceYears", 4),
        "education": body.get("education", "Bachelor of Science"),
        "location": body.get("location", "Remote"),
        "workMode": body.get("workMode", "remote")
    })
    
    # Load the trusted job record from DynamoDB, rather than trusting browser input.
    job_data = None
    jobs_table_name = os.environ.get("JOBS_TABLE")
    if jobs_table_name and not is_local_development():
        try:
            response = boto3.resource("dynamodb").Table(jobs_table_name).get_item(Key={"id": job_id})
            job_data = response.get("Item")
        except Exception as err:
            print(f"DynamoDB job lookup error: {err}")
            return make_response(500, {"success": False, "error": "The selected job could not be loaded."})
    elif is_local_development():
        job_data = next((job for job in DEFAULT_SAMPLE_JOBS if job["id"] == job_id), None) or body.get("jobData")

    if not job_data:
        return make_response(404, {"success": False, "error": "The selected job was not found."})
        
    analysis_id = f"analysis-{uuid.uuid4().hex[:8]}"
    state_machine_arn = os.environ.get("STATE_MACHINE_ARN")
    
    if state_machine_arn and not is_local_development():
        try:
            table_name = os.environ.get("ANALYSIS_TABLE")
            if not table_name:
                raise RuntimeError("The analysis table is not configured.")
            dynamodb = boto3.resource("dynamodb")
            dynamodb.Table(table_name).put_item(Item={
                "analysisId": analysis_id,
                "userId": user["userId"],
                "jobId": job_id,
                "applicationId": application_id,
                "status": "QUEUED",
                "progress": 0,
                "createdAt": int(time.time()),
                "ttlEpoch": int(time.time()) + (90 * 86400)
            })
            sfn = boto3.client("stepfunctions")
            sfn.start_execution(
                stateMachineArn=state_machine_arn,
                name=analysis_id,
                input=json.dumps({
                    "analysisId": analysis_id,
                    "userId": user["userId"],
                    "jobId": job_id,
                    "applicationId": application_id,
                    "s3Bucket": os.environ.get("RESUME_BUCKET_NAME", ""),
                    "s3Key": s3_key,
                    "resumeFeatures": candidate_profile,
                    "jobData": job_data
                }, default=dynamodb_value_to_json)
            )
            return make_response(202, {
                "success": True,
                "analysisId": analysis_id,
                "status": "QUEUED",
                "message": "Asynchronous Step Functions execution initiated."
            })
        except Exception as err:
            print(f"Step Functions start execution failed: {err}")
            try:
                boto3.resource("dynamodb").Table(os.environ["ANALYSIS_TABLE"]).update_item(
                    Key={"analysisId": analysis_id},
                    UpdateExpression="SET #st = :failed, progress = :progress",
                    ExpressionAttributeNames={"#st": "status"},
                    ExpressionAttributeValues={":failed": "FAILED", ":progress": 100}
                )
            except Exception as update_err:
                print(f"Could not mark failed analysis record: {update_err}")
            return make_response(500, {"success": False, "error": "The match analysis could not be started."})

    if not is_local_development():
        return make_response(500, {"success": False, "error": "The analysis workflow is not configured."})

    # Local demo fallback uses deterministic sample-profile scoring.
    result = calculate_match(candidate_profile, job_data)
    record = {
        "analysisId": analysis_id,
        "userId": user["userId"],
        "jobId": job_id,
        "applicationId": application_id,
        "status": "COMPLETE",
        "progress": 100,
        "score": result["overallScore"],
        "breakdown": result["breakdown"],
        "matchedSkills": result["matchedSkills"],
        "missingSkills": result["missingSkills"],
        "recommendations": result["recommendations"],
        "aiProvider": "deterministic-engine",
        "createdAt": int(time.time())
    }
    
    table_name = os.environ.get("ANALYSIS_TABLE")
    if table_name and not is_local_development():
        try:
            dynamodb = boto3.resource("dynamodb")
            table = dynamodb.Table(table_name)
            table.put_item(Item=record)
        except Exception as err:
            print(f"DynamoDB put analysis record error: {err}")
            return make_response(500, {"success": False, "error": "The analysis result could not be saved."})
            
    return make_response(200, {
        "success": True,
        "analysisId": analysis_id,
        "status": "COMPLETE",
        "result": record
    })


def handle_get_analysis(analysis_id: str, event: Dict[str, Any]) -> Dict[str, Any]:
    """Retrieve analysis record by ID from DynamoDB."""
    user, error = require_user(event)
    if error:
        return error
    table_name = os.environ.get("ANALYSIS_TABLE")
    if table_name and not is_local_development():
        try:
            dynamodb = boto3.resource("dynamodb")
            table = dynamodb.Table(table_name)
            response = table.get_item(Key={"analysisId": analysis_id}, ConsistentRead=True)
            item = response.get("Item")
            if item:
                if item.get("userId") != user["userId"]:
                    return make_response(404, {"success": False, "error": "Analysis record not found."})
                return make_response(200, {"success": True, "result": item})
        except Exception as err:
            print(f"DynamoDB get analysis record error: {err}")
            return make_response(500, {"success": False, "error": "The analysis result could not be loaded."})
    elif not is_local_development():
        return make_response(500, {"success": False, "error": "The analysis table is not configured."})
            
    return make_response(404, {"success": False, "error": "Analysis record not found."})


def handler(event: Dict[str, Any], context: Any) -> Dict[str, Any]:
    """Main API Gateway router."""
    http_method = event.get("httpMethod") or event.get("requestContext", {}).get("http", {}).get("method", "GET")
    raw_path = event.get("path") or event.get("rawPath", "/api/health")
    
    # Handle CORS preflight
    if http_method == "OPTIONS":
        return make_response(200, {"status": "ok"})
        
    print(f"API Request: {http_method} {raw_path}")
    
    try:
        if raw_path == "/api/health":
            return make_response(200, {
                "status": "ok",
                "service": "ai-job-portal-api",
                "awsRuntime": "Python 3.12 Serverless",
                "region": os.environ.get("AWS_REGION", "us-east-1")
            })

        if raw_path == "/api/jobs":
            if http_method == "GET":
                return handle_get_jobs(event)
            if http_method == "POST":
                return handle_post_jobs(event)

        if raw_path == "/api/resumes/presign" and http_method == "POST":
            return handle_presign_resume(event)

        if raw_path == "/api/applications":
            if http_method == "GET":
                return handle_get_applications(event)
            if http_method == "POST":
                return handle_post_applications(event)

        if raw_path == "/api/recruiter/applications" and http_method == "GET":
            return handle_get_recruiter_applications(event)

        if raw_path.startswith("/api/recruiter/applications/") and raw_path.endswith("/resume") and http_method == "GET":
            path_parameters = event.get("pathParameters") or {}
            application_id = path_parameters.get("applicationId") or raw_path.split("/")[-2]
            return handle_get_recruiter_resume(application_id, event)

        if raw_path == "/api/analysis" and http_method == "POST":
            return handle_start_analysis(event)

        if http_method == "GET" and raw_path.startswith("/api/analysis/"):
            analysis_id = raw_path.split("/")[-1]
            return handle_get_analysis(analysis_id, event)

        return make_response(404, {"success": False, "error": f"Route {raw_path} not found."})
    except (json.JSONDecodeError, ValueError) as err:
        return make_response(400, {"success": False, "error": str(err)})
    except Exception as err:
        print(f"Unhandled API error: {err}")
        return make_response(500, {"success": False, "error": "The request could not be completed."})
