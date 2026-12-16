#!/usr/bin/env node
/**
 * AI Job Portal — CDK Application Entry Point
 *
 * Stacks deployed in dependency order:
 *   1. FoundationStack   — VPC, Cognito, KMS, S3 resume bucket
 *   2. DatabaseStack     — RDS PostgreSQL, Secrets Manager, Security Groups
 *   3. AnalysisStack     — DynamoDB, Step Functions, Lambda, Bedrock IAM
 *   4. HostingStack      — ECS Fargate, ALB, ECR, WAF
 *   5. MonitoringStack   — CloudWatch dashboards, alarms, SNS
 *
 * Usage (all commands are MANUAL AWS STEPS — NOT EXECUTED by this assistant):
 *   cdk synth   — synthesize CloudFormation templates (safe, no AWS calls)
 *   cdk diff    — show what will change (requires AWS credentials)
 *   cdk deploy  — deploy to your AWS account (requires AWS credentials)
 *
 * Set the following before running:
 *   export CDK_DEFAULT_ACCOUNT=<your-12-digit-account-id>
 *   export CDK_DEFAULT_REGION=us-east-1
 *   export DEPLOYMENT_ENV=production   # or staging / development
 *   export ALERT_EMAIL=devops@yourdomain.com
 */
import "source-map-support/register";
import { App } from "aws-cdk-lib";
import { FoundationStack } from "../lib/foundation-stack";
import { DatabaseStack } from "../lib/database-stack";
import { AnalysisStack } from "../lib/analysis-stack";
import { HostingStack } from "../lib/hosting-stack";
import { MonitoringStack } from "../lib/monitoring-stack";

const app = new App();

const environment = (
  app.node.tryGetContext("environment") ??
  process.env.DEPLOYMENT_ENV ??
  "development"
) as "development" | "staging" | "production";

if (!["development", "staging", "production"].includes(environment)) {
  throw new Error("DEPLOYMENT_ENV must be development, staging, or production");
}

const alertEmail =
  app.node.tryGetContext("alertEmail") ??
  process.env.ALERT_EMAIL ??
  "devops@yourdomain.com"; // REPLACE with your real email

const bedrockModelId =
  process.env.BEDROCK_MODEL_ID ?? "anthropic.claude-3-haiku-20240307-v1:0";

const env = {
  account: process.env.CDK_DEFAULT_ACCOUNT,
  region: process.env.CDK_DEFAULT_REGION ?? "us-east-1",
};

const stackId = (name: string) => `AiJobPortal-${environment}-${name}`;

// ── Stack 1: Foundation ───────────────────────────────────────────────────
const foundation = new FoundationStack(app, stackId("Foundation"), {
  environment,
  env,
  description: "AI Job Portal: VPC, Cognito, KMS, private S3 resume bucket",
});

// ── Stack 2: Database ─────────────────────────────────────────────────────
const database = new DatabaseStack(app, stackId("Database"), {
  environment,
  env,
  vpc: foundation.vpc,
  encryptionKey: foundation.resumeKey,
  description: "AI Job Portal: RDS PostgreSQL 16, Secrets Manager, Security Groups",
});
database.addStackDependency(foundation);

// ── Stack 3: Analysis Workflow ────────────────────────────────────────────
const analysis = new AnalysisStack(app, stackId("Analysis"), {
  environment,
  env,
  vpc: foundation.vpc,
  resumeBucket: foundation.resumeBucket,
  encryptionKey: foundation.resumeKey,
  bedrockModelId,
  description: "AI Job Portal: Step Functions, Lambda, Bedrock, DynamoDB analysis workflow",
});
analysis.addStackDependency(foundation);

// ── Stack 4: Hosting ──────────────────────────────────────────────────────
const hosting = new HostingStack(app, stackId("Hosting"), {
  environment,
  env,
  vpc: foundation.vpc,
  dbSecurityGroup: database.dbSecurityGroup,
  dbSecret: database.dbSecret,
  encryptionKey: foundation.resumeKey,
  resumeBucketName: foundation.resumeBucketName,
  cognitoUserPoolId: foundation.userPoolId,
  cognitoClientId: foundation.userPoolClientId,
  analysisTableName: analysis.analysisTable.tableName,
  stateMachineArn: analysis.stateMachine.stateMachineArn,
  bedrockModelId,
  description: "AI Job Portal: ECS Fargate, ALB, ECR, WAF",
});
hosting.addStackDependency(database);
hosting.addStackDependency(analysis);

// ── Stack 5: Monitoring ───────────────────────────────────────────────────
const ecsEnv = environment;
const monitoring = new MonitoringStack(app, stackId("Monitoring"), {
  environment,
  env,
  alertEmail,
  ecsClusterName: `ai-job-portal-${ecsEnv}`,
  ecsServiceName: `ai-job-portal-web-${ecsEnv}`,
  stateMachineName: `ai-job-portal-analysis-${ecsEnv}`,
  lambdaExtractFunctionName: `ai-job-portal-extract-text-${ecsEnv}`,
  lambdaBedrockFunctionName: `ai-job-portal-bedrock-analysis-${ecsEnv}`,
  dbInstanceIdentifier: `ai-job-portal-postgres-${ecsEnv}`,
  description: "AI Job Portal: CloudWatch dashboards, alarms, SNS",
});
monitoring.addStackDependency(hosting);
monitoring.addStackDependency(analysis);
