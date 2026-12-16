# AI Job Portal AWS Manual Deployment Guide

## What this guide deploys

The project uses private S3 for the website and resume files, Cognito Hosted UI for sign-in, an API Gateway HTTP API protected by Cognito JWTs, Python Lambda functions, DynamoDB, Step Functions, Bedrock, CloudWatch alarms, and an SNS alarm topic. By default, API Gateway and a small Lambda serve the website over HTTPS. CloudFront OAC is optional and requires AWS account verification. This deployment has no SNS email subscription; view alarm state in CloudWatch. WAF is optional and disabled by default.

**AWS account boundary:** run the AWS console actions yourself in your AWS account. No resources have been created by editing these local project files.

## Phase 1 — Prepare the local files

1. Use Python 3.12 on your computer. The Lambda packaging script downloads the parser and Bedrock SDK dependencies, so it needs an internet connection.
2. In PowerShell, open the project folder and package the Lambda functions:

   ```powershell
   python scripts/package_lambdas.py
   ```

3. The script creates these files in `dist/`:

   - `api_handler.zip`
   - `worker_extract_text.zip`
   - `worker_bedrock_analysis.zip`
   - `website_handler.zip`

   The ZIP filenames inside match the handler module names in CloudFormation. Do not rename the Python modules inside the ZIP files.

4. Resume parsing supports TXT, DOCX, and text-based PDF files. A scanned PDF that contains only page images needs OCR and is not supported by this project version.

## Phase 2 — Create the CloudFormation stack

1. Sign in to the AWS Management Console and select the AWS Region for the project. The defaults use Amazon Nova Micro, which supports the Converse API in `us-east-1`; `us-east-1` is the guide's default.
2. Open **CloudFormation** → **Stacks** → **Create stack** → **With new resources (standard)**.
3. Choose **Upload a template file**, select the project's `template.yaml`, then choose **Next**.
4. Enter a stack name, for example `ai-job-portal-serverless`.
5. Set the parameters:

   | Parameter | Value |
   |---|---|
   | Environment | `production` |
   | BedrockModelId | `amazon.nova-micro-v1:0` |
   | BedrockFoundationModelId | `amazon.nova-micro-v1:0` |
   | EnableCloudFront | `false` |
   | EnableWaf | `false` |

   If AWS no longer lists that model ID when you deploy, select a current Converse-compatible model/inference profile and enter both the invocation ID and its underlying foundation model ID. The IAM policy needs both values to scope Bedrock access.

6. Choose **Next** through the remaining screens. On the review screen, acknowledge that CloudFormation will create IAM roles with custom names (`CAPABILITY_NAMED_IAM`). Create the stack and wait until its status is **CREATE_COMPLETE**.
7. On the stack's **Outputs** tab, copy these values somewhere safe for the next phases:

   - `WebsiteURL`
   - `ApiGatewayEndpoint`
   - `WebsiteBucketName`
   - `JobsTableName`
   - `CognitoUserPoolId`
   - `CognitoClientId`
   - `CognitoHostedUIDomain`
   - `PrivateResumeBucketName`

8. No email confirmation is needed. The CloudWatch alarms are visible in the CloudWatch console; the SNS topic has no email subscriber in this deployment.

### Optional CloudFront and WAF

The default stack sets `EnableCloudFront` to `false`; the website remains private in S3 and API Gateway serves it over HTTPS. If AWS verifies the account for CloudFront, set `EnableCloudFront` to `true` to use CloudFront OAC instead. WAF is available only with CloudFront; leave `EnableWaf` set to `false` unless wanted, as it adds a separate cost.

## Phase 3 — Upload the Python Lambda code

CloudFormation creates the Lambda functions with placeholder code. Upload the real ZIP bundles you packaged in Phase 1:

1. Open **Lambda** in the same Region as the stack.
2. Open `ai-job-portal-api-production` → **Code** → **Upload from** → **.zip file** → select `dist/api_handler.zip` → **Save**.
3. Repeat for the other functions:

   | Lambda function | ZIP to upload |
   |---|---|
   | `ai-job-portal-extract-text-production` | `dist/worker_extract_text.zip` |
   | `ai-job-portal-bedrock-analysis-production` | `dist/worker_bedrock_analysis.zip` |
   | `ai-job-portal-website-production` | `dist/website_handler.zip` (when `EnableCloudFront=false`) |

   If you used a different Environment value, replace `production` in each function name with that value.

4. Confirm each Lambda's **Runtime settings → Handler** still matches the template:
   - API: `api_handler.handler`
   - Extract worker: `worker_extract_text.handler`
   - Bedrock worker: `worker_bedrock_analysis.handler`
   - Website: `website_handler.handler`

## Phase 4 — Check Amazon Bedrock access

1. Open **Amazon Bedrock** in the same Region.
2. Find Amazon Nova Micro in the model catalog or playground and check its current access/terms requirements for your account.
3. Confirm that its invocation ID matches `BedrockModelId` and its base model ID matches `BedrockFoundationModelId` in the stack. The default IDs use the Bedrock Converse API.
4. Bedrock is metered usage. It is not included in the general Free Tier assumptions; review the model's current price and your usage before testing.

## Phase 5 — Add sample jobs to DynamoDB

The jobs table is initially empty. Seed it so job browsing and analysis have real DynamoDB records.

**Option A — Use the included script:** in PowerShell, use the `JobsTableName` output and your AWS CLI/SDK sign-in:

```powershell
python scripts/seed_dynamodb.py --table "<JobsTableName output>" --region "<stack-region>"
```

This script reads only the `jobs` array in `seed_data.json`; each job uses the DynamoDB partition key `id`.

**Option B — Use the console:** open **DynamoDB** → **Tables** → the `JobsTableName` table → **Explore table items** → **Create item**. Add one item from `seed_data.json` at a time and keep its `id` value, such as `job-101`, as a String attribute.

## Phase 6 — Set up the Cognito users

1. Open `WebsiteURL` from the stack output. Choose **Sign in**; the Cognito Hosted UI provides sign-in and sign-up.
2. Create a test account and complete email verification.
3. New signed-in users without a group are treated as job seekers. To grant recruiter access, open **Amazon Cognito** → **User pools** → the `CognitoUserPoolId` pool → **Groups** → **Recruiter** → **Add user to group**, then choose the account you created.
4. Sign out and sign in again after group membership changes so the new group claim appears in the token.

The project uses Hosted UI OAuth authorization code with PKCE. API Gateway validates the Cognito JWT. Recruiter-only job posting is checked using the `Recruiter` group claim; browser role headers are not trusted by AWS.

## Phase 7 — Configure and upload the website

1. Open `frontend/config.js` in a text editor.
2. Replace the three placeholders with the exact stack output values:

   ```javascript
   window.APP_CONFIG = Object.freeze({
     apiBaseUrl: "<ApiGatewayEndpoint>",
     cognitoDomain: "<CognitoHostedUIDomain>",
     cognitoClientId: "<CognitoClientId>"
   });
   ```

   These are public website settings, not passwords or secret keys. Do not add AWS credentials to frontend files.

3. Open **Amazon S3** → the `WebsiteBucketName` bucket → **Upload** → **Add files**. Select every file in `frontend/` (`index.html`, `styles.css`, `app.js`, `auth.js`, and the edited `config.js`) and upload them at the bucket root.
4. With the default API Gateway delivery, open `WebsiteURL`; its Lambda reads the frontend files from the private bucket. If CloudFront delivery is enabled, create a CloudFront invalidation for `/*` and reopen `WebsiteURL` after it completes.

## Updating the deployed app for recruiter resume viewing

The recruiter page now lists applications for jobs posted by the signed-in recruiter. The resume button requests a short-lived private S3 link after the API verifies both Recruiter-group membership and job ownership. To apply this code to an existing deployment, the project owner must:

1. Run `python scripts/package_lambdas.py` from the project folder.
2. In **CloudFormation** → **Stacks**, open `ai-job-portal-serverless` → **Update**. Upload the current `template.yaml` and complete the update. This adds the protected recruiter API routes and the API Lambda's S3 read/KMS decrypt permissions.
3. After the stack reaches **UPDATE_COMPLETE**, open **Lambda** → `ai-job-portal-api-production` → **Upload from** → **.zip file** and select `dist/api_handler.zip`.
4. Open the private `WebsiteBucketName` bucket and upload the updated `frontend/index.html`, `frontend/styles.css`, and `frontend/app.js` at the bucket root. Keep the existing deployed `config.js` values; do not replace them with placeholders.
5. Sign in as a recruiter, publish a job from that recruiter account, then have a separate candidate account upload a resume and apply. Return to **Recruiter Console** and choose **Refresh applicants**. If the console shows the recruiter access notice, confirm this user belongs to the Cognito `Recruiter` group and sign out and back in. Seeded jobs without a `recruiterId` are not shown to individual recruiters.

The resume bucket stays private. The API never returns an S3 object key in the applicant list, and each view URL expires after five minutes. PDF and text resumes can normally open in the browser; DOCX behavior depends on the browser and may download the file.

### Publish the recruiter access notice update

This UI-only update does not require another CloudFormation or Lambda change. Upload the current `frontend/index.html`, `frontend/styles.css`, and `frontend/app.js` to the root of `WebsiteBucketName`, keeping the existing `config.js`. The HTML uses versioned URLs for the updated app script and stylesheet to bypass cached copies. Reopen `WebsiteURL` and hard-refresh the page. A signed-in user without the `Recruiter` group will see an access notice in **Recruiter Console**. A recruiter will open directly to **Recruiter Console**, where **Candidate Applications** and the job form appear; the job-seeker tabs, including **Browse Positions**, are hidden for recruiter sign-ins. After adding a user to the group, sign out and sign in again to get a new token.

## Phase 8 — Walk through the application

1. Open `WebsiteURL` and sign in with the Cognito test account.
2. Confirm sample jobs appear. If none appear, check that the sample records were added to `JobsTableName`.
3. As a job seeker, upload a small TXT, DOCX, or text-based PDF resume. The browser requests a short-lived presigned URL and sends the file directly to the private S3 bucket. The bucket applies its default KMS encryption.
4. Select a job and run match analysis. The API starts Step Functions; the page polls the API until the result is saved to DynamoDB.
5. To test job posting and applicant review, add the recruiter account to the Cognito `Recruiter` group, sign in again, and publish a position. Have a candidate apply, then refresh the recruiter applicant list and select **View resume**.
6. If something fails, review **CloudWatch → Log groups** for the matching Lambda function and the Step Functions execution history. Never copy resume contents into logs or screenshots.

## Cost and cleanup notes

- Usage and Free Tier eligibility vary by Region, account age, and current AWS pricing. Do not assume a zero bill; review **Billing and Cost Management** before deployment.
- A customer-managed KMS key, Amazon Bedrock inference, API Gateway requests, and optional AWS WAF can create charges even for a small demo. Delete resources when finished and check the current rates first.
- To remove the project, first empty both S3 buckets (`WebsiteBucketName` and `PrivateResumeBucketName`) in the S3 console. Then delete the CloudFormation stack. CloudFormation schedules KMS key deletion according to the template's configured waiting period.
