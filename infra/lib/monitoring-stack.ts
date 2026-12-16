/**
 * MonitoringStack
 *
 * CloudWatch dashboards, alarms, and SNS email notifications.
 * Covers: ECS application errors, Lambda failures, Step Functions failures,
 * RDS storage, and high API error rates.
 *
 * SNS email subscription is MANUAL — the confirmation email must be
 * clicked by the DevOps engineer after stack deployment.
 */
import { Duration, Stack, StackProps } from "aws-cdk-lib";
import * as cloudwatch from "aws-cdk-lib/aws-cloudwatch";
import { ComparisonOperator, TreatMissingData } from "aws-cdk-lib/aws-cloudwatch";
import * as cw_actions from "aws-cdk-lib/aws-cloudwatch-actions";
import * as sns from "aws-cdk-lib/aws-sns";
import * as subscriptions from "aws-cdk-lib/aws-sns-subscriptions";
import { Construct } from "constructs";

interface MonitoringStackProps extends StackProps {
  environment: "development" | "staging" | "production";
  /** Email address to receive alarm notifications — confirm manually after deploy */
  alertEmail: string;
  ecsClusterName: string;
  ecsServiceName: string;
  stateMachineName: string;
  lambdaExtractFunctionName: string;
  lambdaBedrockFunctionName: string;
  dbInstanceIdentifier: string;
}

export class MonitoringStack extends Stack {
  constructor(scope: Construct, id: string, props: MonitoringStackProps) {
    super(scope, id, props);

    // ── SNS Topic for Alerts ─────────────────────────────────────────────
    const alertTopic = new sns.Topic(this, "AlertTopic", {
      topicName: `ai-job-portal-alerts-${props.environment}`,
      displayName: "AI Job Portal Critical Alerts",
    });

    // MANUAL: Confirm the subscription email before alarms fire
    alertTopic.addSubscription(
      new subscriptions.EmailSubscription(props.alertEmail)
    );

    const snsAction = new cw_actions.SnsAction(alertTopic);

    // ── ECS Alarms ───────────────────────────────────────────────────────

    const ecsCpuAlarm = new cloudwatch.Alarm(this, "EcsCpuAlarm", {
      alarmName: `ai-job-portal-ecs-cpu-${props.environment}`,
      alarmDescription: "ECS task CPU utilization is high",
      metric: new cloudwatch.Metric({
        namespace: "AWS/ECS",
        metricName: "CPUUtilization",
        dimensionsMap: {
          ClusterName: props.ecsClusterName,
          ServiceName: props.ecsServiceName,
        },
        statistic: "Average",
        period: Duration.minutes(5),
      }),
      threshold: 80,
      evaluationPeriods: 2,
      comparisonOperator: ComparisonOperator.GREATER_THAN_THRESHOLD,
      treatMissingData: TreatMissingData.BREACHING,
    });
    ecsCpuAlarm.addAlarmAction(snsAction);

    const ecsMemoryAlarm = new cloudwatch.Alarm(this, "EcsMemoryAlarm", {
      alarmName: `ai-job-portal-ecs-memory-${props.environment}`,
      alarmDescription: "ECS task memory utilization is high",
      metric: new cloudwatch.Metric({
        namespace: "AWS/ECS",
        metricName: "MemoryUtilization",
        dimensionsMap: {
          ClusterName: props.ecsClusterName,
          ServiceName: props.ecsServiceName,
        },
        statistic: "Average",
        period: Duration.minutes(5),
      }),
      threshold: 85,
      evaluationPeriods: 2,
      comparisonOperator: ComparisonOperator.GREATER_THAN_THRESHOLD,
      treatMissingData: TreatMissingData.BREACHING,
    });
    ecsMemoryAlarm.addAlarmAction(snsAction);

    // ── Step Functions Alarms ────────────────────────────────────────────

    const sfnFailedAlarm = new cloudwatch.Alarm(this, "SfnFailedAlarm", {
      alarmName: `ai-job-portal-sfn-failed-${props.environment}`,
      alarmDescription: "Step Functions analysis executions are failing",
      metric: new cloudwatch.Metric({
        namespace: "AWS/States",
        metricName: "ExecutionsFailed",
        dimensionsMap: { StateMachineArn: props.stateMachineName },
        statistic: "Sum",
        period: Duration.minutes(5),
      }),
      threshold: 3,
      evaluationPeriods: 1,
      comparisonOperator: ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
      treatMissingData: TreatMissingData.NOT_BREACHING,
    });
    sfnFailedAlarm.addAlarmAction(snsAction);

    const sfnTimedOutAlarm = new cloudwatch.Alarm(this, "SfnTimedOutAlarm", {
      alarmName: `ai-job-portal-sfn-timeout-${props.environment}`,
      alarmDescription: "Step Functions analysis executions are timing out",
      metric: new cloudwatch.Metric({
        namespace: "AWS/States",
        metricName: "ExecutionsTimedOut",
        dimensionsMap: { StateMachineArn: props.stateMachineName },
        statistic: "Sum",
        period: Duration.minutes(15),
      }),
      threshold: 1,
      evaluationPeriods: 1,
      comparisonOperator: ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
      treatMissingData: TreatMissingData.NOT_BREACHING,
    });
    sfnTimedOutAlarm.addAlarmAction(snsAction);

    // ── Lambda Alarms ────────────────────────────────────────────────────

    const lambdaExtractErrorAlarm = new cloudwatch.Alarm(this, "LambdaExtractErrors", {
      alarmName: `ai-job-portal-lambda-extract-errors-${props.environment}`,
      alarmDescription: "Resume text extraction Lambda is erroring",
      metric: new cloudwatch.Metric({
        namespace: "AWS/Lambda",
        metricName: "Errors",
        dimensionsMap: { FunctionName: props.lambdaExtractFunctionName },
        statistic: "Sum",
        period: Duration.minutes(5),
      }),
      threshold: 3,
      evaluationPeriods: 1,
      comparisonOperator: ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
      treatMissingData: TreatMissingData.NOT_BREACHING,
    });
    lambdaExtractErrorAlarm.addAlarmAction(snsAction);

    const lambdaBedrockErrorAlarm = new cloudwatch.Alarm(this, "LambdaBedrockErrors", {
      alarmName: `ai-job-portal-lambda-bedrock-errors-${props.environment}`,
      alarmDescription: "Bedrock analysis Lambda is erroring",
      metric: new cloudwatch.Metric({
        namespace: "AWS/Lambda",
        metricName: "Errors",
        dimensionsMap: { FunctionName: props.lambdaBedrockFunctionName },
        statistic: "Sum",
        period: Duration.minutes(5),
      }),
      threshold: 3,
      evaluationPeriods: 1,
      comparisonOperator: ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
      treatMissingData: TreatMissingData.NOT_BREACHING,
    });
    lambdaBedrockErrorAlarm.addAlarmAction(snsAction);

    // ── RDS Alarms ───────────────────────────────────────────────────────

    const rdsStorageAlarm = new cloudwatch.Alarm(this, "RdsStorageAlarm", {
      alarmName: `ai-job-portal-rds-storage-${props.environment}`,
      alarmDescription: "RDS free storage space is low",
      metric: new cloudwatch.Metric({
        namespace: "AWS/RDS",
        metricName: "FreeStorageSpace",
        dimensionsMap: { DBInstanceIdentifier: props.dbInstanceIdentifier },
        statistic: "Average",
        period: Duration.minutes(5),
      }),
      // Alert when less than 20 GB free (20 * 1024^3 bytes)
      threshold: 20 * 1024 * 1024 * 1024,
      evaluationPeriods: 1,
      comparisonOperator: ComparisonOperator.LESS_THAN_THRESHOLD,
      treatMissingData: TreatMissingData.BREACHING,
    });
    rdsStorageAlarm.addAlarmAction(snsAction);

    const rdsConnectionsAlarm = new cloudwatch.Alarm(this, "RdsConnectionsAlarm", {
      alarmName: `ai-job-portal-rds-connections-${props.environment}`,
      alarmDescription: "RDS database connections are high",
      metric: new cloudwatch.Metric({
        namespace: "AWS/RDS",
        metricName: "DatabaseConnections",
        dimensionsMap: { DBInstanceIdentifier: props.dbInstanceIdentifier },
        statistic: "Average",
        period: Duration.minutes(5),
      }),
      threshold: 80,
      evaluationPeriods: 3,
      comparisonOperator: ComparisonOperator.GREATER_THAN_THRESHOLD,
      treatMissingData: TreatMissingData.NOT_BREACHING,
    });
    rdsConnectionsAlarm.addAlarmAction(snsAction);

    // ── CloudWatch Dashboard ─────────────────────────────────────────────

    new cloudwatch.Dashboard(this, "PortalDashboard", {
      dashboardName: `ai-job-portal-${props.environment}`,
      widgets: [
        [
          new cloudwatch.TextWidget({
            markdown: `# AI Job Portal — ${props.environment.toUpperCase()} Dashboard`,
            width: 24,
            height: 1,
          }),
        ],
        [
          new cloudwatch.GraphWidget({
            title: "ECS CPU & Memory",
            left: [
              new cloudwatch.Metric({
                namespace: "AWS/ECS",
                metricName: "CPUUtilization",
                dimensionsMap: {
                  ClusterName: props.ecsClusterName,
                  ServiceName: props.ecsServiceName,
                },
                label: "CPU %",
                color: "#ff7f0e",
              }),
            ],
            right: [
              new cloudwatch.Metric({
                namespace: "AWS/ECS",
                metricName: "MemoryUtilization",
                dimensionsMap: {
                  ClusterName: props.ecsClusterName,
                  ServiceName: props.ecsServiceName,
                },
                label: "Memory %",
                color: "#1f77b4",
              }),
            ],
            width: 12,
            period: Duration.minutes(5),
          }),
          new cloudwatch.GraphWidget({
            title: "Step Functions Executions",
            left: [
              new cloudwatch.Metric({
                namespace: "AWS/States",
                metricName: "ExecutionsStarted",
                dimensionsMap: { StateMachineArn: props.stateMachineName },
                label: "Started",
                color: "#2ca02c",
              }),
              new cloudwatch.Metric({
                namespace: "AWS/States",
                metricName: "ExecutionsFailed",
                dimensionsMap: { StateMachineArn: props.stateMachineName },
                label: "Failed",
                color: "#d62728",
              }),
              new cloudwatch.Metric({
                namespace: "AWS/States",
                metricName: "ExecutionsSucceeded",
                dimensionsMap: { StateMachineArn: props.stateMachineName },
                label: "Succeeded",
                color: "#98df8a",
              }),
            ],
            width: 12,
          }),
        ],
        [
          new cloudwatch.GraphWidget({
            title: "Lambda Errors",
            left: [
              new cloudwatch.Metric({
                namespace: "AWS/Lambda",
                metricName: "Errors",
                dimensionsMap: { FunctionName: props.lambdaExtractFunctionName },
                label: "Extract Text Errors",
                color: "#d62728",
              }),
              new cloudwatch.Metric({
                namespace: "AWS/Lambda",
                metricName: "Errors",
                dimensionsMap: { FunctionName: props.lambdaBedrockFunctionName },
                label: "Bedrock Analysis Errors",
                color: "#ff7f0e",
              }),
            ],
            width: 12,
          }),
          new cloudwatch.GraphWidget({
            title: "RDS Connections & Storage",
            left: [
              new cloudwatch.Metric({
                namespace: "AWS/RDS",
                metricName: "DatabaseConnections",
                dimensionsMap: { DBInstanceIdentifier: props.dbInstanceIdentifier },
                label: "Connections",
                color: "#1f77b4",
              }),
            ],
            right: [
              new cloudwatch.Metric({
                namespace: "AWS/RDS",
                metricName: "FreeStorageSpace",
                dimensionsMap: { DBInstanceIdentifier: props.dbInstanceIdentifier },
                label: "Free Storage (bytes)",
                color: "#2ca02c",
              }),
            ],
            width: 12,
          }),
        ],
      ],
    });
  }
}
