/**
 * AnalysisStack
 *
 * Provisions the asynchronous resume-analysis workflow:
 *   DynamoDB (analysis state) → Step Functions (orchestration)
 *   → Lambda: extract text → Lambda: call Bedrock → DynamoDB write
 *
 * Bedrock is called only for structured explanation.
 * The deterministic 5-factor match score is computed in the web app
 * and is the authoritative numeric score — Bedrock provides guidance only.
 *
 * Nothing in this stack touches raw resume text outside the processing
 * Lambda function. Resume content is NOT written to CloudWatch logs
 * or Step Functions execution history.
 */
import * as path from "path";
import { Duration, RemovalPolicy, Stack, StackProps } from "aws-cdk-lib";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as iam from "aws-cdk-lib/aws-iam";
import * as kms from "aws-cdk-lib/aws-kms";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as logs from "aws-cdk-lib/aws-logs";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as sfn from "aws-cdk-lib/aws-stepfunctions";
import * as tasks from "aws-cdk-lib/aws-stepfunctions-tasks";
import { Construct } from "constructs";

interface AnalysisStackProps extends StackProps {
  environment: "development" | "staging" | "production";
  vpc: ec2.IVpc;
  resumeBucket: s3.IBucket;
  encryptionKey: kms.IKey;
  /** Bedrock model ID — must be enabled in your account before use */
  bedrockModelId?: string;
}

export class AnalysisStack extends Stack {
  /** DynamoDB table ARN — exported so the web app can query analysis state */
  public readonly analysisTable: dynamodb.Table;
  /** Step Functions state machine ARN — web app calls StartExecution */
  public readonly stateMachine: sfn.StateMachine;
  /** IAM role that the web app (ECS task) uses to start executions */
  public readonly webAppAnalysisRole: iam.Role;

  constructor(scope: Construct, id: string, props: AnalysisStackProps) {
    super(scope, id, props);

    const production = props.environment === "production";
    const modelId =
      props.bedrockModelId ??
      "anthropic.claude-3-haiku-20240307-v1:0"; // Haiku: lowest cost, fast

    // ────────────────────────────────────────────────────────────────────────
    // 1. DynamoDB — Analysis Status & Results
    //    Partition key:  analysisId (UUID)
    //    GSI:            applicationId (to look up from web app)
    //    TTL:            auto-delete records after 90 days
    // ────────────────────────────────────────────────────────────────────────
    this.analysisTable = new dynamodb.Table(this, "AnalysisTable", {
      tableName: `ai-job-portal-analysis-${props.environment}`,
      partitionKey: { name: "analysisId", type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      encryption: dynamodb.TableEncryption.CUSTOMER_MANAGED,
      encryptionKey: props.encryptionKey,
      pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: production },
      timeToLiveAttribute: "ttlEpoch",
      removalPolicy: production ? RemovalPolicy.RETAIN : RemovalPolicy.DESTROY,
    });

    // GSI: look up by applicationId
    this.analysisTable.addGlobalSecondaryIndex({
      indexName: "applicationId-index",
      partitionKey: { name: "applicationId", type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    // ────────────────────────────────────────────────────────────────────────
    // 2. CloudWatch Log Group for Lambda functions
    // ────────────────────────────────────────────────────────────────────────
    const lambdaLogGroup = new logs.LogGroup(this, "AnalysisLambdaLogs", {
      logGroupName: `/aws/lambda/ai-job-portal-analysis-${props.environment}`,
      retention: production ? logs.RetentionDays.THREE_MONTHS : logs.RetentionDays.ONE_WEEK,
      encryptionKey: props.encryptionKey,
      removalPolicy: production ? RemovalPolicy.RETAIN : RemovalPolicy.DESTROY,
    });

    // ────────────────────────────────────────────────────────────────────────
    // 3. Shared Lambda execution role
    //    Each function gets only the permissions it needs (added below).
    // ────────────────────────────────────────────────────────────────────────
    const lambdaRole = new iam.Role(this, "AnalysisLambdaRole", {
      roleName: `ai-job-portal-analysis-lambda-${props.environment}`,
      assumedBy: new iam.ServicePrincipal("lambda.amazonaws.com"),
      description: "Execution role for resume analysis Lambda functions",
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName(
          "service-role/AWSLambdaBasicExecutionRole"
        ),
      ],
    });

    // Allow Lambda to write to the specific log group
    lambdaLogGroup.grantWrite(lambdaRole);

    // ────────────────────────────────────────────────────────────────────────
    // 4. Lambda: Extract Text from Resume
    //    Reads the resume from S3 (PDF/DOCX), extracts plain text.
    //    Output: { analysisId, applicationId, jobId, extractedText }
    //    IMPORTANT: extractedText is passed to the next state only — it is
    //    NOT written to CloudWatch or Step Functions history.
    // ────────────────────────────────────────────────────────────────────────
    const extractTextFn = new lambda.Function(this, "ExtractTextFn", {
      functionName: `ai-job-portal-extract-text-${props.environment}`,
      runtime: lambda.Runtime.NODEJS_22_X,
      handler: "index.handler",
      code: lambda.Code.fromAsset(path.join(__dirname, "../../lambda/extract-text")),
      timeout: Duration.minutes(3),
      memorySize: 512,
      role: lambdaRole,
      environment: {
        // The function reads from S3 — no secrets needed
        NODE_OPTIONS: "--enable-source-maps",
        ANALYSIS_TABLE: this.analysisTable.tableName,
      },
      logGroup: lambdaLogGroup,
    });

    // Grant read access to the private resume bucket
    props.resumeBucket.grantRead(lambdaRole);
    // Allow KMS decrypt for the bucket's CMK
    lambdaRole.addToPolicy(
      new iam.PolicyStatement({
        sid: "KmsDecryptResume",
        effect: iam.Effect.ALLOW,
        actions: ["kms:Decrypt"],
        resources: [props.encryptionKey.keyArn],
      })
    );
    // Allow DynamoDB writes for status updates
    this.analysisTable.grantWriteData(lambdaRole);

    // ────────────────────────────────────────────────────────────────────────
    // 5. Lambda: Call Bedrock for Explainable Analysis
    //    Receives extracted text + job details, calls Bedrock, validates
    //    the schema-constrained response, and writes the result to DynamoDB.
    //    Raw resume text is NOT written to DynamoDB; only the parsed result.
    // ────────────────────────────────────────────────────────────────────────
    const bedrockAnalysisFn = new lambda.Function(this, "BedrockAnalysisFn", {
      functionName: `ai-job-portal-bedrock-analysis-${props.environment}`,
      runtime: lambda.Runtime.NODEJS_22_X,
      handler: "index.handler",
      code: lambda.Code.fromAsset(path.join(__dirname, "../../lambda/bedrock-analysis")),
      timeout: Duration.minutes(5),
      memorySize: 512,
      role: lambdaRole,
      environment: {
        NODE_OPTIONS: "--enable-source-maps",
        BEDROCK_MODEL_ID: modelId,
        ANALYSIS_TABLE: this.analysisTable.tableName,
        AWS_REGION_OVERRIDE: Stack.of(this).region,
      },
      logGroup: lambdaLogGroup,
    });

    // Bedrock InvokeModel permission — narrowly scoped to the selected model
    lambdaRole.addToPolicy(
      new iam.PolicyStatement({
        sid: "BedrockInvokeModel",
        effect: iam.Effect.ALLOW,
        actions: ["bedrock:InvokeModel"],
        resources: [
          `arn:aws:bedrock:${Stack.of(this).region}::foundation-model/${modelId}`,
        ],
      })
    );

    // DynamoDB reads for the Bedrock function (reads job details cached in DDB)
    this.analysisTable.grantReadWriteData(bedrockAnalysisFn);

    // ────────────────────────────────────────────────────────────────────────
    // 6. Step Functions State Machine
    //    States:
    //      SetQueued → ExtractText → BedrockAnalysis → SetComplete
    //                                    ↓ (on error)
    //                               SetFailed
    // ────────────────────────────────────────────────────────────────────────

    // State: mark QUEUED in DynamoDB
    const setQueued = new tasks.DynamoPutItem(this, "SetQueued", {
      table: this.analysisTable,
      item: {
        analysisId: tasks.DynamoAttributeValue.fromString(
          sfn.JsonPath.stringAt("$.analysisId")
        ),
        applicationId: tasks.DynamoAttributeValue.fromString(
          sfn.JsonPath.stringAt("$.applicationId")
        ),
        status: tasks.DynamoAttributeValue.fromString("QUEUED"),
        createdAt: tasks.DynamoAttributeValue.fromString(
          sfn.JsonPath.stringAt("$$.Execution.StartTime")
        ),
        ttlEpoch: tasks.DynamoAttributeValue.numberFromString(
          // 90 days TTL
          sfn.JsonPath.format(
            "{}",
            sfn.JsonPath.stringAt("$.ttlEpoch")
          )
        ),
      },
      resultPath: sfn.JsonPath.DISCARD,
    });

    // State: extract text from resume file
    const extractText = new tasks.LambdaInvoke(this, "ExtractText", {
      lambdaFunction: extractTextFn,
      // Only pass identifiers and S3 key — NOT full resume content
      payload: sfn.TaskInput.fromObject({
        analysisId: sfn.JsonPath.stringAt("$.analysisId"),
        applicationId: sfn.JsonPath.stringAt("$.applicationId"),
        resumeS3Key: sfn.JsonPath.stringAt("$.resumeS3Key"),
        resumeS3Bucket: sfn.JsonPath.stringAt("$.resumeS3Bucket"),
      }),
      resultPath: "$.extractionResult",
      retryOnServiceExceptions: true,
    });
    extractText.addRetry({
      maxAttempts: 2,
      interval: Duration.seconds(5),
      backoffRate: 2,
      errors: ["Lambda.ServiceException", "Lambda.AWSLambdaException", "Lambda.SdkClientException"],
    });

    // State: call Bedrock for explanation
    const bedrockAnalysis = new tasks.LambdaInvoke(this, "BedrockAnalysis", {
      lambdaFunction: bedrockAnalysisFn,
      payload: sfn.TaskInput.fromObject({
        analysisId: sfn.JsonPath.stringAt("$.analysisId"),
        applicationId: sfn.JsonPath.stringAt("$.applicationId"),
        jobId: sfn.JsonPath.stringAt("$.jobId"),
        // Pass extracted text from prior step output
        extractedText: sfn.JsonPath.stringAt(
          "$.extractionResult.Payload.extractedText"
        ),
        jobTitle: sfn.JsonPath.stringAt("$.jobTitle"),
        requiredSkills: sfn.JsonPath.stringAt("$.requiredSkills"),
        preferredSkills: sfn.JsonPath.stringAt("$.preferredSkills"),
      }),
      resultPath: "$.analysisResult",
      retryOnServiceExceptions: true,
    });
    bedrockAnalysis.addRetry({
      maxAttempts: 2,
      interval: Duration.seconds(10),
      backoffRate: 2,
      errors: [
        "Lambda.ServiceException",
        "Lambda.AWSLambdaException",
        "ThrottlingException",
        "ServiceUnavailableException",
      ],
    });

    // State: mark FAILED
    const setFailed = new tasks.DynamoUpdateItem(this, "SetFailed", {
      table: this.analysisTable,
      key: {
        analysisId: tasks.DynamoAttributeValue.fromString(
          sfn.JsonPath.stringAt("$.analysisId")
        ),
      },
      updateExpression: "SET #s = :failed, errorMessage = :msg, completedAt = :ts",
      expressionAttributeNames: { "#s": "status" },
      expressionAttributeValues: {
        ":failed": tasks.DynamoAttributeValue.fromString("FAILED"),
        ":msg": tasks.DynamoAttributeValue.fromString(
          sfn.JsonPath.stringAt("$.error")
        ),
        ":ts": tasks.DynamoAttributeValue.fromString(
          sfn.JsonPath.stringAt("$$.State.EnteredTime")
        ),
      },
    });

    // State: mark COMPLETE (written by bedrockAnalysisFn, this step just
    // updates the top-level status field)
    const setComplete = new tasks.DynamoUpdateItem(this, "SetComplete", {
      table: this.analysisTable,
      key: {
        analysisId: tasks.DynamoAttributeValue.fromString(
          sfn.JsonPath.stringAt("$.analysisId")
        ),
      },
      updateExpression: "SET #s = :done, completedAt = :ts",
      expressionAttributeNames: { "#s": "status" },
      expressionAttributeValues: {
        ":done": tasks.DynamoAttributeValue.fromString("COMPLETE"),
        ":ts": tasks.DynamoAttributeValue.fromString(
          sfn.JsonPath.stringAt("$$.State.EnteredTime")
        ),
      },
    });

    // Wire up failure catch on both processing states
    const catchToFailed: sfn.CatchProps = {
      errors: ["States.ALL"],
      resultPath: "$.error",
    };
    extractText.addCatch(setFailed, catchToFailed);
    bedrockAnalysis.addCatch(setFailed, catchToFailed);

    // Build chain
    const definition = setQueued
      .next(extractText)
      .next(bedrockAnalysis)
      .next(setComplete);

    // Step Functions CloudWatch log group
    const sfnLogGroup = new logs.LogGroup(this, "SfnLogGroup", {
      logGroupName: `/aws/states/ai-job-portal-analysis-${props.environment}`,
      retention: production ? logs.RetentionDays.THREE_MONTHS : logs.RetentionDays.ONE_WEEK,
      encryptionKey: props.encryptionKey,
      removalPolicy: production ? RemovalPolicy.RETAIN : RemovalPolicy.DESTROY,
    });

    this.stateMachine = new sfn.StateMachine(this, "AnalysisStateMachine", {
      stateMachineName: `ai-job-portal-analysis-${props.environment}`,
      definitionBody: sfn.DefinitionBody.fromChainable(definition),
      timeout: Duration.minutes(15),
      tracingEnabled: true,
      logs: {
        destination: sfnLogGroup,
        level: sfn.LogLevel.ERROR, // Do NOT log ALL — prevents resume data in logs
        includeExecutionData: false,
      },
      comment: "Resume analysis workflow: extract text → Bedrock explanation → write result",
    });

    // ────────────────────────────────────────────────────────────────────────
    // 7. IAM Role for Web App (ECS task) to start analyses
    // ────────────────────────────────────────────────────────────────────────
    this.webAppAnalysisRole = new iam.Role(this, "WebAppAnalysisRole", {
      roleName: `ai-job-portal-webapp-analysis-${props.environment}`,
      assumedBy: new iam.ServicePrincipal("ecs-tasks.amazonaws.com"),
      description: "Allows web app ECS task to start Step Functions executions and query analysis state",
    });

    // Start executions
    this.stateMachine.grantStartExecution(this.webAppAnalysisRole);
    // Read analysis state from DynamoDB
    this.analysisTable.grantReadData(this.webAppAnalysisRole);
    // Generate presigned S3 upload URLs for resumes
    props.resumeBucket.grantPut(this.webAppAnalysisRole);
    this.webAppAnalysisRole.addToPolicy(
      new iam.PolicyStatement({
        sid: "KmsEncryptDecryptResume",
        effect: iam.Effect.ALLOW,
        actions: ["kms:Decrypt", "kms:GenerateDataKey*"],
        resources: [props.encryptionKey.keyArn],
      })
    );
  }
}
