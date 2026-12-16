# AI Job Portal — AWS Architecture

## Topology

```text
Browser ── HTTPS ──> API Gateway HTTP API
  ├── website routes ──> static-site Lambda ──> private S3 website bucket
  ├── Cognito Hosted UI (OAuth authorization code + PKCE)
  └── API routes
        ├── public: GET /api/health, GET /api/jobs
        └── Cognito JWT required: uploads, candidate applications, recruiter applicant/resume access, analysis, job posting
               └── Python Lambda API ──> DynamoDB
                      ├── presigned PUT / recruiter-only short-lived GET ──> private KMS-encrypted resume bucket
                      └── Step Functions
                            ├── text extraction Lambda
                            └── Bedrock analysis Lambda ──> AnalysisTable

Optional: CloudFront OAC can serve the private website bucket when account verification is complete.
```

## AWS Services

| Service | Use in this project |
|---|---|
| Amazon S3 | Private website assets and private resume storage. The website Lambda reads only allowlisted assets; resumes use the customer-managed KMS key, candidate uploads use short-lived PUT URLs, and authorized recruiters receive short-lived GET URLs. |
| Amazon CloudFront | Optional HTTPS website delivery with Origin Access Control after AWS account verification; optionally protected by WAF. |
| Amazon Cognito | User Pool, Hosted UI, OAuth authorization code with PKCE, and the `Recruiter` group used for recruiter permissions. |
| Amazon API Gateway | HTTP API routing. JWT authorizer protects write routes, recruiter applicant/resume routes, and analysis result reads; health and job listing routes are public. |
| AWS Lambda | Python 3.12 static-site handler, API handler, resume parser, and Bedrock worker. IAM roles grant access to the resources each function uses. |
| Amazon DynamoDB | Jobs, applications, and analysis tables. Analysis items are keyed by analysis ID and include the user ID for result ownership checks. |
| AWS Step Functions | Runs extraction and Bedrock analysis asynchronously; failed executions update their analysis record to `FAILED`. |
| Amazon Bedrock | Converse API for structured skill-gap feedback. A deterministic five-factor score remains the numeric score source. |
| AWS KMS | Customer-managed key encrypts uploaded resumes at rest. DynamoDB also has server-side encryption enabled. |
| Amazon CloudWatch | API, Lambda, and Step Functions alarms and operational logs. Resume text is processed in memory and should not be logged. |
| Amazon SNS | Alarm topic referenced by CloudWatch alarms. This deployment has no email subscriber; view alarm state in CloudWatch. |
| AWS WAF | Optional CloudFront web ACL; disabled by default and available only when CloudFront delivery is enabled. |

## Resume analysis flow

1. The user signs in through Cognito. API Gateway validates the access-token JWT for protected routes.
2. The job seeker asks the API for an upload URL. Lambda creates a short-lived S3 presigned PUT URL under `resumes/<Cognito-sub>/<random-file-id>.<extension>`.
3. The browser uploads directly to S3. The private bucket applies its default KMS key; resume file bytes do not pass through API Gateway or Lambda.
4. The API checks that the selected job exists and that the resume key belongs to the signed-in user. It writes a `QUEUED` analysis item and starts Step Functions.
5. The extraction Lambda reads TXT, DOCX, or text-based PDF content from S3, detects skills and basic profile features in memory, then returns those features. Scanned image-only PDFs are not OCR-processed.
6. The Bedrock Lambda calculates the deterministic match score and uses Bedrock Converse to produce structured matching skills, missing skills, and recommendations. It saves the result with the owner user ID in `AnalysisTable`.
7. The website polls `GET /api/analysis/{analysisId}`. Lambda returns the result only to its owner. The workflow marks failed analyses so the page can show a failure state.

## Recruiter resume viewing flow

1. A recruiter signs in with a Cognito JWT that includes the `Recruiter` group.
2. `GET /api/recruiter/applications` checks the Recruiter group, finds jobs whose `recruiterId` matches the signed-in Cognito subject, and queries applications for only those jobs through `JobIdIndex`.
3. When the recruiter selects **View resume**, `GET /api/recruiter/applications/{applicationId}/resume` checks the Recruiter group again, loads the application and its job, and verifies that the recruiter owns that job.
4. Lambda returns a five-minute S3 presigned GET URL only after the ownership check. The resume bucket remains private; the browser never receives AWS credentials or a raw bucket listing.

The recruiter API returns applicant and application display fields but does not include the S3 object key. The recruiter Lambda role needs `s3:GetObject` and KMS decrypt permission for the existing resume bucket/key; DynamoDB query access is restricted to the applications table's `JobIdIndex`.

## Deterministic scoring

`lambda_functions/matching_engine.py` produces an explainable score from five factors: required skills (40%), experience (25%), education (15%), preferred skills (10%), and location/work-mode fit (10%). Bedrock provides additional natural-language recommendations; it does not replace the numeric score.

## Access controls

- The website S3 bucket is private. By default, a least-privilege Lambda serves the allowlisted site files through API Gateway; if enabled, CloudFront reads the bucket through OAC.
- Cognito JWTs are validated by API Gateway. The API Lambda reads identity from authorizer claims; it ignores role headers in AWS.
- A user without the `Recruiter` group is treated as a job seeker. Job creation, recruiter applicant listing, and resume URL generation require the `Recruiter` group; resume URL generation also checks ownership of the job.
- Resume object keys are scoped to the authenticated Cognito `sub`, and analysis reads check the stored owner ID.
- The resume bucket blocks public access, enforces TLS, and encrypts objects with a customer-managed KMS key.
- The local simulator uses mock role headers and sample data only outside the AWS Lambda runtime; it does not call AWS.
