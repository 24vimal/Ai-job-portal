import { Duration, RemovalPolicy, Stack, StackProps } from "aws-cdk-lib";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as rds from "aws-cdk-lib/aws-rds";
import * as kms from "aws-cdk-lib/aws-kms";
import * as secretsmanager from "aws-cdk-lib/aws-secretsmanager";
import { Construct } from "constructs";

interface DatabaseStackProps extends StackProps {
  environment: "development" | "staging" | "production";
  vpc: ec2.IVpc;
  encryptionKey: kms.IKey;
}

export class DatabaseStack extends Stack {
  public readonly dbSecurityGroup: ec2.SecurityGroup;
  public readonly dbSecret: secretsmanager.Secret;
  public readonly dbEndpoint: string;

  constructor(scope: Construct, id: string, props: DatabaseStackProps) {
    super(scope, id, props);

    const production = props.environment === "production";

    // ── Security Groups ──────────────────────────────────────────────────
    this.dbSecurityGroup = new ec2.SecurityGroup(this, "DbSecurityGroup", {
      vpc: props.vpc,
      description: "SG for RDS PostgreSQL - AI Job Portal",
      allowAllOutbound: false,
    });

    // ── Credentials ──────────────────────────────────────────────────────
    this.dbSecret = new secretsmanager.Secret(this, "DbCredentials", {
      secretName: `ai-job-portal/${props.environment}/db-credentials`,
      description: "RDS PostgreSQL master credentials — AI Job Portal",
      encryptionKey: props.encryptionKey,
      generateSecretString: {
        secretStringTemplate: JSON.stringify({ username: "jobportal_admin" }),
        generateStringKey: "password",
        excludeCharacters: '"@/\\',
        passwordLength: 32,
      },
      removalPolicy: production ? RemovalPolicy.RETAIN : RemovalPolicy.DESTROY,
    });

    // ── Subnet Group ─────────────────────────────────────────────────────
    const subnetGroup = new rds.SubnetGroup(this, "DbSubnetGroup", {
      description: "Private subnet group for AI Job Portal RDS",
      vpc: props.vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_ISOLATED },
      removalPolicy: production ? RemovalPolicy.RETAIN : RemovalPolicy.DESTROY,
    });

    // ── RDS Instance ─────────────────────────────────────────────────────
    const dbInstance = new rds.DatabaseInstance(this, "PostgresInstance", {
      engine: rds.DatabaseInstanceEngine.postgres({
        version: rds.PostgresEngineVersion.VER_16,
      }),
      instanceType: ec2.InstanceType.of(
        ec2.InstanceClass.T3,
        production ? ec2.InstanceSize.SMALL : ec2.InstanceSize.MICRO
      ),
      vpc: props.vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_ISOLATED },
      subnetGroup,
      securityGroups: [this.dbSecurityGroup],
      credentials: rds.Credentials.fromSecret(this.dbSecret),
      databaseName: "ai_job_portal",
      storageEncrypted: true,
      storageEncryptionKey: props.encryptionKey,
      multiAz: production,
      backupRetention: production ? Duration.days(7) : Duration.days(1),
      deletionProtection: production,
      removalPolicy: production ? RemovalPolicy.RETAIN : RemovalPolicy.DESTROY,
      enablePerformanceInsights: production,
      autoMinorVersionUpgrade: true,
      cloudwatchLogsExports: ["postgresql", "upgrade"],
      cloudwatchLogsRetention: production ? 90 : 7,
    });

    this.dbEndpoint = dbInstance.dbInstanceEndpointAddress;
  }
}
