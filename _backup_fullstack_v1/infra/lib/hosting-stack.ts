/**
 * HostingStack
 *
 * ECS Fargate service hosting the Next.js application behind an
 * Application Load Balancer. Replaces the previously documented
 * App Runner approach (App Runner stopped accepting new customers
 * on 2026-03-31).
 *
 * Architecture:
 *   Internet → ALB (public subnets) → ECS Fargate tasks (private subnets)
 *                                           → RDS PostgreSQL (private subnets)
 *                                           → S3 resume bucket
 *                                           → Step Functions
 *
 * WAF Web ACL is attached to the ALB with AWS managed rule groups.
 */
import { CfnOutput, Duration, RemovalPolicy, Stack, StackProps } from "aws-cdk-lib";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as ecr from "aws-cdk-lib/aws-ecr";
import * as ecs from "aws-cdk-lib/aws-ecs";
import * as elbv2 from "aws-cdk-lib/aws-elasticloadbalancingv2";
import * as iam from "aws-cdk-lib/aws-iam";
import * as kms from "aws-cdk-lib/aws-kms";
import * as logs from "aws-cdk-lib/aws-logs";
import * as secretsmanager from "aws-cdk-lib/aws-secretsmanager";
import * as wafv2 from "aws-cdk-lib/aws-wafv2";
import { Construct } from "constructs";

interface HostingStackProps extends StackProps {
  environment: "development" | "staging" | "production";
  vpc: ec2.IVpc;
  dbSecurityGroup: ec2.SecurityGroup;
  dbSecret: secretsmanager.ISecret;
  encryptionKey: kms.IKey;
  resumeBucketName: string;
  cognitoUserPoolId: string;
  cognitoClientId: string;
  analysisTableName: string;
  stateMachineArn: string;
  /** Bedrock model ID for the web app to pass to the workflow */
  bedrockModelId?: string;
}

export class HostingStack extends Stack {
  public readonly albDnsName: string;

  constructor(scope: Construct, id: string, props: HostingStackProps) {
    super(scope, id, props);

    const production = props.environment === "production";
    const modelId = props.bedrockModelId ?? "anthropic.claude-3-haiku-20240307-v1:0";

    // ── ECR Repository ───────────────────────────────────────────────────
    // The Docker image is built and pushed manually — see AWS-MANUAL-HANDOFF.md
    const ecrRepo = new ecr.Repository(this, "WebAppRepo", {
      repositoryName: `ai-job-portal-web-${props.environment}`,
      imageScanOnPush: true,
      encryptionKey: props.encryptionKey,
      // Retain images in production; allow destroy in dev/staging
      removalPolicy: production
        ? RemovalPolicy.RETAIN
        : RemovalPolicy.DESTROY,
    });

    // ── ECS Cluster ──────────────────────────────────────────────────────
    const cluster = new ecs.Cluster(this, "AppCluster", {
      clusterName: `ai-job-portal-${props.environment}`,
      vpc: props.vpc,
      containerInsightsV2: production
        ? ecs.ContainerInsights.ENHANCED
        : ecs.ContainerInsights.DISABLED,
    });

    // ── CloudWatch Log Group for container logs ───────────────────────────
    const appLogGroup = new logs.LogGroup(this, "AppLogGroup", {
      logGroupName: `/ecs/ai-job-portal-web-${props.environment}`,
      retention: production ? logs.RetentionDays.THREE_MONTHS : logs.RetentionDays.ONE_WEEK,
      encryptionKey: props.encryptionKey,
      removalPolicy: production
        ? RemovalPolicy.RETAIN
        : RemovalPolicy.DESTROY,
    });

    // ── Task Execution Role (pull image, write logs) ──────────────────────
    const executionRole = new iam.Role(this, "TaskExecutionRole", {
      roleName: `ai-job-portal-ecs-execution-${props.environment}`,
      assumedBy: new iam.ServicePrincipal("ecs-tasks.amazonaws.com"),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName(
          "service-role/AmazonECSTaskExecutionRolePolicy"
        ),
      ],
    });
    // Allow reading the DB secret to inject into the container environment
    executionRole.addToPolicy(
      new iam.PolicyStatement({
        sid: "SecretsManagerReadDbSecret",
        effect: iam.Effect.ALLOW,
        actions: ["secretsmanager:GetSecretValue", "secretsmanager:DescribeSecret"],
        resources: [props.dbSecret.secretArn],
      })
    );
    executionRole.addToPolicy(
      new iam.PolicyStatement({
        sid: "KmsDecryptDbSecret",
        effect: iam.Effect.ALLOW,
        actions: ["kms:Decrypt"],
        resources: [props.encryptionKey.keyArn],
      })
    );

    // ── Task Role (application runtime permissions) ───────────────────────
    const taskRole = new iam.Role(this, "TaskRole", {
      roleName: `ai-job-portal-ecs-task-${props.environment}`,
      assumedBy: new iam.ServicePrincipal("ecs-tasks.amazonaws.com"),
    });

    // Allow task to generate presigned S3 URLs for resume uploads
    taskRole.addToPolicy(
      new iam.PolicyStatement({
        sid: "S3ResumeUpload",
        effect: iam.Effect.ALLOW,
        actions: ["s3:PutObject", "s3:GetObject"],
        resources: [`arn:aws:s3:::${props.resumeBucketName}/*`],
      })
    );
    taskRole.addToPolicy(
      new iam.PolicyStatement({
        sid: "KmsEncryptDecryptResume",
        effect: iam.Effect.ALLOW,
        actions: ["kms:Decrypt", "kms:GenerateDataKey*"],
        resources: [props.encryptionKey.keyArn],
      })
    );

    // Allow task to start Step Functions executions (resume analysis)
    taskRole.addToPolicy(
      new iam.PolicyStatement({
        sid: "StartAnalysis",
        effect: iam.Effect.ALLOW,
        actions: ["states:StartExecution"],
        resources: [props.stateMachineArn],
      })
    );

    // Allow task to read DynamoDB analysis results
    taskRole.addToPolicy(
      new iam.PolicyStatement({
        sid: "ReadAnalysisTable",
        effect: iam.Effect.ALLOW,
        actions: ["dynamodb:GetItem", "dynamodb:Query"],
        resources: [
          `arn:aws:dynamodb:${Stack.of(this).region}:${Stack.of(this).account}:table/${props.analysisTableName}`,
          `arn:aws:dynamodb:${Stack.of(this).region}:${Stack.of(this).account}:table/${props.analysisTableName}/index/*`,
        ],
      })
    );

    // ── Fargate Task Definition ──────────────────────────────────────────
    const taskDef = new ecs.FargateTaskDefinition(this, "WebTaskDef", {
      family: `ai-job-portal-web-${props.environment}`,
      cpu: 512,
      memoryLimitMiB: 1024,
      executionRole,
      taskRole,
    });

    taskDef.addContainer("WebContainer", {
      image: ecs.ContainerImage.fromEcrRepository(ecrRepo, "latest"),
      portMappings: [{ containerPort: 3000 }],
      logging: ecs.LogDrivers.awsLogs({
        streamPrefix: "web",
        logGroup: appLogGroup,
      }),
      // Runtime environment (non-secret values)
      environment: {
        NODE_ENV: "production",
        PORT: "3000",
        NEXT_TELEMETRY_DISABLED: "1",
        NEXT_PUBLIC_AWS_REGION: Stack.of(this).region,
        NEXT_PUBLIC_COGNITO_USER_POOL_ID: props.cognitoUserPoolId,
        NEXT_PUBLIC_COGNITO_USER_POOL_CLIENT_ID: props.cognitoClientId,
        AWS_S3_RESUME_BUCKET: props.resumeBucketName,
        AWS_ANALYSIS_TABLE: props.analysisTableName,
        AWS_STEP_FUNCTIONS_ARN: props.stateMachineArn,
        AWS_BEDROCK_MODEL_ID: modelId,
        AI_MATCHING_ENABLED: "true",
        BEDROCK_AI_ENABLED: "true",
      },
      // Secrets — injected from Secrets Manager at container start
      secrets: {
        // DB secret format: { username, password, host, port, dbname }
        DATABASE_URL: ecs.Secret.fromSecretsManager(
          secretsmanager.Secret.fromSecretCompleteArn(
            this,
            "ImportedDbSecret",
            props.dbSecret.secretArn
          ),
          "connectionString"
        ),
        SESSION_SECRET: ecs.Secret.fromSecretsManager(
          secretsmanager.Secret.fromSecretNameV2(
            this,
            "SessionSecret",
            `ai-job-portal/${props.environment}/session-secret`
          )
        ),
      },
      healthCheck: {
        command: ["CMD-SHELL", "curl -f http://localhost:3000/api/health || exit 1"],
        interval: Duration.seconds(30),
        timeout: Duration.seconds(5),
        retries: 3,
        startPeriod: Duration.seconds(60),
      },
    });

    // ── ALB Security Group ──────────────────────────────────────────────
    const albSG = new ec2.SecurityGroup(this, "AlbSG", {
      vpc: props.vpc,
      description: "SG for ALB - AI Job Portal",
      allowAllOutbound: true,
    });
    albSG.addIngressRule(ec2.Peer.anyIpv4(), ec2.Port.tcp(80), "Allow HTTP");
    albSG.addIngressRule(ec2.Peer.anyIpv4(), ec2.Port.tcp(443), "Allow HTTPS");

    // ── ECS Application Security Group ──────────────────────────────────
    const appSecurityGroup = new ec2.SecurityGroup(this, "AppSecurityGroup", {
      vpc: props.vpc,
      description: "SG for ECS Fargate tasks - AI Job Portal",
      allowAllOutbound: true,
    });

    // ECS tasks accept HTTP traffic only from ALB
    appSecurityGroup.addIngressRule(
      albSG,
      ec2.Port.tcp(3000),
      "Allow traffic from ALB to ECS tasks"
    );

    // Allow ECS tasks to reach RDS PostgreSQL (defined here so DatabaseStack does not depend on HostingStack)
    new ec2.CfnSecurityGroupIngress(this, "DbFromAppIngress", {
      groupId: props.dbSecurityGroup.securityGroupId,
      sourceSecurityGroupId: appSecurityGroup.securityGroupId,
      ipProtocol: "tcp",
      fromPort: 5432,
      toPort: 5432,
      description: "Allow PostgreSQL access from ECS tasks",
    });

    // ── Application Load Balancer ────────────────────────────────────────
    const alb = new elbv2.ApplicationLoadBalancer(this, "Alb", {
      loadBalancerName: `ai-job-portal-${props.environment}`,
      vpc: props.vpc,
      internetFacing: true,
      vpcSubnets: { subnetType: ec2.SubnetType.PUBLIC },
      securityGroup: albSG,
    });

    // ── ECS Fargate Service ──────────────────────────────────────────────
    const service = new ecs.FargateService(this, "WebService", {
      serviceName: `ai-job-portal-web-${props.environment}`,
      cluster,
      taskDefinition: taskDef,
      desiredCount: production ? 2 : 1,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_ISOLATED },
      securityGroups: [appSecurityGroup],
      assignPublicIp: false,
      enableExecuteCommand: !production, // Allow ecs exec for debugging in non-prod
      circuitBreaker: { rollback: true },
      minHealthyPercent: 50,
    });

    // ── Target Group & Listener ──────────────────────────────────────────
    const targetGroup = new elbv2.ApplicationTargetGroup(this, "TargetGroup", {
      vpc: props.vpc,
      port: 3000,
      protocol: elbv2.ApplicationProtocol.HTTP,
      targets: [service],
      healthCheck: {
        path: "/api/health",
        interval: Duration.seconds(30),
        healthyHttpCodes: "200",
      },
      deregistrationDelay: Duration.seconds(30),
    });

    // HTTP listener — redirects to HTTPS in production
    alb.addListener("HttpListener", {
      port: 80,
      open: true,
      defaultAction: production
        ? elbv2.ListenerAction.redirect({
            protocol: "HTTPS",
            port: "443",
            permanent: true,
          })
        : elbv2.ListenerAction.forward([targetGroup]),
    });

    // HTTPS listener (production only — requires ACM certificate)
    if (production) {
      // MANUAL AWS STEP: Replace with your real ACM certificate ARN
      // alb.addListener("HttpsListener", {
      //   port: 443,
      //   certificates: [elbv2.ListenerCertificate.fromArn("<ACM_CERT_ARN>")],
      //   defaultTargetGroups: [targetGroup],
      // });
    }

    // ── WAF Web ACL ──────────────────────────────────────────────────────
    const wafAcl = new wafv2.CfnWebACL(this, "WafAcl", {
      name: `ai-job-portal-waf-${props.environment}`,
      scope: "REGIONAL", // REGIONAL for ALB; CLOUDFRONT only for us-east-1
      defaultAction: { allow: {} },
      visibilityConfig: {
        sampledRequestsEnabled: true,
        cloudWatchMetricsEnabled: true,
        metricName: `AiJobPortalWaf${props.environment}`,
      },
      rules: [
        {
          name: "AWSManagedRulesCommonRuleSet",
          priority: 1,
          overrideAction: { none: {} },
          statement: {
            managedRuleGroupStatement: {
              vendorName: "AWS",
              name: "AWSManagedRulesCommonRuleSet",
            },
          },
          visibilityConfig: {
            sampledRequestsEnabled: true,
            cloudWatchMetricsEnabled: true,
            metricName: "CommonRuleSet",
          },
        },
        {
          name: "AWSManagedRulesKnownBadInputsRuleSet",
          priority: 2,
          overrideAction: { none: {} },
          statement: {
            managedRuleGroupStatement: {
              vendorName: "AWS",
              name: "AWSManagedRulesKnownBadInputsRuleSet",
            },
          },
          visibilityConfig: {
            sampledRequestsEnabled: true,
            cloudWatchMetricsEnabled: true,
            metricName: "KnownBadInputs",
          },
        },
        {
          name: "AWSManagedRulesAmazonIpReputationList",
          priority: 3,
          overrideAction: { none: {} },
          statement: {
            managedRuleGroupStatement: {
              vendorName: "AWS",
              name: "AWSManagedIpReputationList",
            },
          },
          visibilityConfig: {
            sampledRequestsEnabled: true,
            cloudWatchMetricsEnabled: true,
            metricName: "IpReputationList",
          },
        },
        {
          // Rate limit API endpoints: 2000 requests / 5 min per IP
          name: "ApiRateLimit",
          priority: 10,
          action: { block: {} },
          statement: {
            rateBasedStatement: {
              limit: 2000,
              aggregateKeyType: "IP",
              scopeDownStatement: {
                byteMatchStatement: {
                  fieldToMatch: { uriPath: {} },
                  positionalConstraint: "STARTS_WITH",
                  searchString: "/api/",
                  textTransformations: [{ priority: 0, type: "LOWERCASE" }],
                },
              },
            },
          },
          visibilityConfig: {
            sampledRequestsEnabled: true,
            cloudWatchMetricsEnabled: true,
            metricName: "ApiRateLimit",
          },
        },
      ],
    });

    // Associate WAF with the ALB
    new wafv2.CfnWebACLAssociation(this, "WafAssociation", {
      resourceArn: alb.loadBalancerArn,
      webAclArn: wafAcl.attrArn,
    });

    // ── Outputs ──────────────────────────────────────────────────────────
    this.albDnsName = alb.loadBalancerDnsName;

    new CfnOutput(this, "AlbDnsName", {
      value: alb.loadBalancerDnsName,
      description: "ALB DNS — point your domain CNAME here",
    });

    new CfnOutput(this, "EcrRepoUri", {
      value: ecrRepo.repositoryUri,
      description: "ECR repository URI — push your Docker image here",
    });
  }
}
