# AI Job Portal — Serverless AWS Cloud Project

A lightweight recruitment application built to demonstrate AWS cloud services: private Amazon S3 for website assets and resumes, Amazon Cognito for sign-in, API Gateway and Python Lambda for the site and API, DynamoDB for data, and Step Functions plus Amazon Bedrock for resume analysis. Recruiters can review applications to their own job postings and open resumes through short-lived private S3 links. CloudFront delivery is optional; the default serves the site through API Gateway while an AWS account completes CloudFront verification.

## AWS Architecture

```text
Browser ──HTTPS──> API Gateway HTTP API
   ├── website routes ──> static-site Lambda ──> private website S3 bucket
   ├── Cognito Hosted UI (OAuth authorization code + PKCE)
   └── API routes (Cognito JWT authorizer) ──> Python Lambda API ──> DynamoDB
                                                      ├── presigned PUT / recruiter-only short-lived GET ──> private KMS-encrypted resume S3 bucket
                                                      └── Step Functions ──> extraction Lambda ──> Bedrock Lambda ──> AnalysisTable

Optional: CloudFront with Origin Access Control can deliver the same private S3 website after AWS verifies the account.
```

## Main Project Files

- `frontend/index.html`, `frontend/styles.css`, `frontend/app.js`: browser interface and API client.
- `frontend/auth.js`: Cognito Hosted UI sign-in using PKCE.
- `frontend/config.js`: public deployment values to fill from CloudFormation outputs before uploading.
- `lambda_functions/api_handler.py`: API Gateway routes and user authorization.
- `lambda_functions/website_handler.py`: serves the allowlisted frontend files from private S3 when API Gateway delivery is selected.
- `lambda_functions/worker_extract_text.py`: TXT, DOCX, and text-based PDF parsing.
- `lambda_functions/worker_bedrock_analysis.py`: deterministic score plus Bedrock recommendations.
- `lambda_functions/matching_engine.py`: explainable five-factor match scoring.
- `template.yaml`: CloudFormation resources, Cognito JWT routes, IAM, S3, DynamoDB, Lambda, API Gateway, Step Functions, CloudWatch, SNS (no email subscriber), and optional CloudFront/WAF.
- `scripts/package_lambdas.py`: creates Lambda ZIPs with the correct handler module names and Python dependencies.
- `scripts/seed_dynamodb.py` and `seed_data.json`: optional sample job data for the deployed table.
- `docs/AWS-MANUAL-HANDOFF.md`: AWS console and deployment sequence.
- `docs/ARCHITECTURE.md`: service roles, request flow, and security details.

Earlier Next.js/CDK/Docker files are still preserved in legacy folders and are not used by this deployment. The active project path is the plain HTML/CSS/JavaScript frontend, Python Lambda code, and `template.yaml`; you do not need Docker, npm, CDK, or a CI/CD pipeline for these steps.

## Run the Local Simulator

Local mode does not call AWS. It uses sample jobs, local role switching, and a mock resume upload endpoint.

```powershell
python local_server.py 8000
```

Open <http://localhost:8000>.

## Manual AWS Deployment

The template provisions infrastructure, but it does not upload application code to the Lambda functions or website bucket. Package the Lambda code locally with Python and an internet connection:

```powershell
python scripts/package_lambdas.py
```

Then follow [docs/AWS-MANUAL-HANDOFF.md](docs/AWS-MANUAL-HANDOFF.md) to create or update the stack, upload each ZIP to the matching Lambda, seed jobs, fill in `frontend/config.js`, and upload the frontend files. All AWS account actions are for the project owner to do manually.

The default Bedrock values use Amazon Nova Micro's Converse-compatible model ID for `us-east-1`. Confirm that the selected model and region are available to your account and review current usage charges before enabling analysis. `EnableCloudFront` and `EnableWaf` default to `false`; CloudFront requires AWS account verification, and WAF applies only when CloudFront is enabled.
