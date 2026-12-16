"""
Unit Tests for Python API Gateway Lambda Handlers
"""

import unittest
import json
import sys
import os

# Add lambda_functions to path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "lambda_functions")))

import api_handler


class TestApiHandlers(unittest.TestCase):

    def test_health_endpoint(self):
        """GET /api/health should return 200 with service status."""
        event = {
            "httpMethod": "GET",
            "path": "/api/health"
        }
        res = api_handler.handler(event, None)
        self.assertEqual(res["statusCode"], 200)
        body = json.loads(res["body"])
        self.assertEqual(body["status"], "ok")
        self.assertEqual(body["service"], "ai-job-portal-api")

    def test_get_jobs_endpoint(self):
        """GET /api/jobs should return list of available jobs."""
        event = {
            "httpMethod": "GET",
            "path": "/api/jobs"
        }
        res = api_handler.handler(event, None)
        self.assertEqual(res["statusCode"], 200)
        body = json.loads(res["body"])
        self.assertTrue(body["success"])
        self.assertTrue(len(body["jobs"]) >= 2)

    def test_presign_resume_allowed_extension(self):
        """POST /api/resumes/presign should accept PDF files."""
        event = {
            "httpMethod": "POST",
            "path": "/api/resumes/presign",
            "body": json.dumps({
                "fileName": "my_resume.pdf",
                "contentType": "application/pdf"
            })
        }
        res = api_handler.handler(event, None)
        self.assertEqual(res["statusCode"], 200)
        body = json.loads(res["body"])
        self.assertTrue(body["success"])
        self.assertIn("uploadUrl", body)
        self.assertTrue(body["s3Key"].endswith(".pdf"))

    def test_presign_resume_rejected_extension(self):
        """POST /api/resumes/presign should reject .exe or invalid files."""
        event = {
            "httpMethod": "POST",
            "path": "/api/resumes/presign",
            "body": json.dumps({
                "fileName": "malicious.exe",
                "contentType": "application/x-msdownload"
            })
        }
        res = api_handler.handler(event, None)
        self.assertEqual(res["statusCode"], 400)
        body = json.loads(res["body"])
        self.assertFalse(body["success"])

    def test_create_application(self):
        """POST /api/applications should record application submission."""
        event = {
            "httpMethod": "POST",
            "path": "/api/applications",
            "body": json.dumps({
                "jobId": "job-101",
                "applicantName": "Alex Rivera",
                "s3Key": "resumes/user-101/alex-resume.pdf"
            })
        }
        res = api_handler.handler(event, None)
        self.assertEqual(res["statusCode"], 201)
        body = json.loads(res["body"])
        self.assertTrue(body["success"])
        self.assertEqual(body["application"]["jobId"], "job-101")
        self.assertEqual(body["application"]["status"], "SUBMITTED")

    def test_run_analysis_deterministic(self):
        """POST /api/analysis should compute match score and provide breakdown."""
        event = {
            "httpMethod": "POST",
            "path": "/api/analysis",
            "body": json.dumps({
                "jobId": "job-101",
                "candidateProfile": {
                    "skills": ["Python", "AWS", "DynamoDB"],
                    "experienceYears": 4,
                    "education": "Bachelor of Science",
                    "location": "Remote",
                    "workMode": "remote"
                }
            })
        }
        res = api_handler.handler(event, None)
        self.assertIn(res["statusCode"], [200, 202])
        body = json.loads(res["body"])
        self.assertTrue(body["success"])
        if res["statusCode"] == 200:
            self.assertIn("score", body["result"])
            self.assertTrue(body["result"]["score"] > 0)


if __name__ == "__main__":
    unittest.main()
