"""
AWS Lambda Worker 1 — Resume Text Extraction
Executes as the first step in AWS Step Functions workflow.
Reads the candidate resume from private S3 bucket, parses metadata & skills,
and outputs structured features for Bedrock match analysis.

PRIVACY & SECURITY:
- Raw resume text is processed strictly in-memory.
- Plain text is NOT written to CloudWatch logs or Step Functions state history.
"""

import os
import json
import re
import zipfile
from io import BytesIO
from xml.etree import ElementTree
try:
    import boto3
except ImportError:
    boto3 = None
from typing import Dict, Any, List

# Common tech skills dictionary for parsing
TECH_SKILLS = [
    "Python", "JavaScript", "TypeScript", "React", "Node.js", "AWS", "DynamoDB",
    "PostgreSQL", "SQL", "Docker", "Kubernetes", "Git", "Java", "C++", "C#",
    "Go", "Rust", "Terraform", "CloudFormation", "GraphQL", "REST", "FastAPI",
    "Django", "Flask", "TailwindCSS", "HTML", "CSS", "Next.js", "Redis", "Kafka",
    "Step Functions", "Bedrock", "Lambda", "S3", "Cognito", "CloudFront"
]


def extract_text_from_bytes(data: bytes, file_ext: str) -> str:
    """Extract readable text from TXT, text-based PDF, or DOCX resume bytes."""
    if file_ext == ".txt":
        return data.decode("utf-8-sig", errors="replace")

    if file_ext == ".pdf":
        try:
            from pypdf import PdfReader
        except ImportError as err:
            raise RuntimeError("The PDF parser dependency is missing from this Lambda package.") from err
        reader = PdfReader(BytesIO(data), strict=False)
        if reader.is_encrypted:
            raise ValueError("Encrypted PDF resumes are not supported.")
        text = "\n".join(page.extract_text() or "" for page in reader.pages)
    elif file_ext == ".docx":
        text_parts = []
        try:
            with zipfile.ZipFile(BytesIO(data)) as document:
                xml = ElementTree.fromstring(document.read("word/document.xml"))
        except (KeyError, zipfile.BadZipFile, ElementTree.ParseError) as err:
            raise ValueError("The uploaded DOCX file is invalid or unreadable.") from err
        text_parts = [node.text or "" for node in xml.iter("{http://schemas.openxmlformats.org/wordprocessingml/2006/main}t")]
        text = " ".join(text_parts)
    else:
        raise ValueError("Only TXT, text-based PDF, and DOCX files are supported.")

    if not text.strip():
        raise ValueError("No extractable text was found. Scanned image-only PDFs need OCR and are not supported.")
    return text


def parse_resume_features(text: str) -> Dict[str, Any]:
    """Parse skills, estimated experience, and education from resume text."""
    text_lower = text.lower()
    
    # 1. Detect skills
    detected_skills = []
    for skill in TECH_SKILLS:
        pattern = r"\b" + re.escape(skill.lower()) + r"\b"
        if re.search(pattern, text_lower):
            detected_skills.append(skill)
            
    # 2. Detect experience years
    years = 1
    exp_matches = re.findall(r"(\d+)\+?\s*(?:years?|yrs?)(?:\s+of)?\s+experience", text_lower)
    if exp_matches:
        try:
            years = int(exp_matches[0])
        except ValueError:
            years = 2
    else:
        # Check for year ranges (e.g. 2019 - 2024)
        year_ranges = re.findall(r"\b(20\d{2})\b", text)
        if len(year_ranges) >= 2:
            try:
                min_yr = min(int(y) for y in year_ranges)
                max_yr = max(int(y) for y in year_ranges)
                diff = max_yr - min_yr
                if 1 <= diff <= 30:
                    years = diff
            except Exception:
                pass

    # 3. Detect education
    education = "Bachelor of Science"
    if "phd" in text_lower or "doctorate" in text_lower:
        education = "Doctorate / Ph.D."
    elif "master" in text_lower or "m.s." in text_lower or "mba" in text_lower:
        education = "Master of Science"
    elif "bachelor" in text_lower or "b.s." in text_lower or "b.e." in text_lower or "b.tech" in text_lower:
        education = "Bachelor of Science"
    elif "associate" in text_lower:
        education = "Associate Degree"

    return {
        "skills": detected_skills,
        "experienceYears": years,
        "education": education,
        "location": "Remote, US",
        "workMode": "remote"
    }


def record_extraction_failure(analysis_id: str, message: str) -> None:
    """Save a fixed, user-safe extraction message without logging resume data."""
    table_name = os.environ.get("ANALYSIS_TABLE")
    if not table_name or not analysis_id or boto3 is None:
        return

    try:
        table = boto3.resource("dynamodb").Table(table_name)
        table.update_item(
            Key={"analysisId": analysis_id},
            UpdateExpression="SET #st = :st, progress = :pr, failureReason = :reason",
            ExpressionAttributeNames={"#st": "status"},
            ExpressionAttributeValues={
                ":st": "FAILED",
                ":pr": 100,
                ":reason": message
            }
        )
    except Exception as err:
        # Keep the original extraction exception as the Step Functions failure.
        print(f"Could not save sanitized extraction failure ({type(err).__name__}).")


def handler(event: Dict[str, Any], context: Any) -> Dict[str, Any]:
    """
    Step Functions Task 1 Handler.
    event = {
        "analysisId": "...",
        "jobId": "...",
        "applicationId": "...",
        "s3Bucket": "...",
        "s3Key": "...",
        "jobData": { ... }
    }
    """
    analysis_id = event.get("analysisId")
    job_id = event.get("jobId")
    s3_bucket = event.get("s3Bucket")
    s3_key = event.get("s3Key")
    
    print(f"Starting text extraction for analysisId: {analysis_id}, s3Key: {s3_key}")
    
    features = {
        "skills": ["Python", "AWS", "REST", "SQL", "Git"],
        "experienceYears": 3,
        "education": "Bachelor of Science",
        "location": "Remote, US",
        "workMode": "remote"
    }
    
    # In a deployed workflow, the API requires an uploaded resume key.
    if s3_bucket and s3_key:
        s3 = boto3.client("s3")
        response = s3.get_object(Bucket=s3_bucket, Key=s3_key)
        with response["Body"] as body:
            data = body.read()
        ext = os.path.splitext(s3_key)[1].lower()
        try:
            text = extract_text_from_bytes(data, ext)
        except ValueError as err:
            message = str(err)
            if ext == ".pdf" and "No extractable text was found" in message:
                message = (
                    "This PDF has no searchable text and appears to be scanned (image-only). "
                    "OCR is not enabled in this deployment. Upload a searchable PDF, DOCX, or TXT resume."
                )
            record_extraction_failure(analysis_id, message)
            raise ValueError(message) from err
        features = parse_resume_features(text)
    elif os.environ.get("AWS_LAMBDA_FUNCTION_NAME"):
        raise ValueError("The analysis workflow did not receive a resume object key.")
            
    # Update DynamoDB status to PROCESSING if table configured
    table_name = os.environ.get("ANALYSIS_TABLE")
    if table_name and analysis_id:
        try:
            dynamodb = boto3.resource("dynamodb")
            table = dynamodb.Table(table_name)
            table.update_item(
                Key={"analysisId": analysis_id},
                UpdateExpression="SET #st = :st, progress = :pr",
                ExpressionAttributeNames={"#st": "status"},
                ExpressionAttributeValues={
                    ":st": "PROCESSING",
                    ":pr": 50
                }
            )
        except Exception as err:
            print(f"DynamoDB status update skipped: {err}")

    # Return extracted features to next Step Functions state
    return {
        "analysisId": analysis_id,
        "userId": event.get("userId", ""),
        "jobId": job_id,
        "applicationId": event.get("applicationId"),
        "resumeFeatures": features,
        "jobData": event.get("jobData", {}),
        "status": "EXTRACTED"
    }
