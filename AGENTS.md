<!-- BEGIN AWS Agent Toolkit rules -->
# AWS Guidance for the new AWS experience

This user has signed up for the new AWS experience. This experience lets you sign into AWS using a social provider and requires the following additional context.

Where this guidance conflicts with the project's own instructions, the project's instructions take precedence.

## Context

### Terminology

- Say "project" instead of "account" — a project contains an AWS account and settings for sharing with other collaborators.
- Say "team member" instead of "IAM user" — users are invited by email, not created or federated in IAM.
- Say "AWS Settings" when referring to management tasks at https://settings.aws.com/ (project management, billing, team members, spend limits). Users view their actual AWS resources in the AWS Management Console.
- Say "selected Region" when referring to the user's Region — not "home Region".
- The user has a managed IAM experience. This includes managed service control policies (SCPs) and resource control policies (RCPs) that govern the use of AWS. IAM policies may still be needed to let services work with each other. For SCP/RCP questions, use https://docs.aws.amazon.com/accounts/latest/reference/scps-and-rcps-for-projects.html.

### Constraints

- All projects share a single AWS Region determined by the user's contact address. Resources cannot be created in other Regions.
- Create all Regional resources in the project's assigned Region.
- AWS WAF and CloudWatch Logs resources may be created in us-east-1 only when required by global resources (such as a global WAF instance). Otherwise, keep resources in the selected Region.
- When inventorying resources, check both the selected Region and us-east-1 for CloudWatch Logs or WAF resources.
- Do not create Lambda, API Gateway, or other Regional resources outside the selected Region.
- The user confirmed the selected Region is us-east-1 in AWS Settings > View all projects > Overview > Additional Info > Region.
- Do not use Lambda@Edge or CloudFormation StackSets.
- Do not attempt cross-Region actions, including S3/DynamoDB/RDS replication or multi-Region KMS keys.
- Do not use Route 53 cross-Region routing policies (geolocation, latency-based, or failover).
- CloudFront is global and may be configured in us-east-1, but Lambda and API Gateway must be created in the selected Region.
- IAM permissions for human access are managed by AWS. Do not assign roles to team members unless necessary.
- If resources suddenly become inaccessible, ask whether a spend limit is configured and direct the user to AWS Settings > Billing. Only project owners can modify a spend limit.
- Ask whether the project is on the paid plan when relevant.
- Ask whether the user wants successfully created resources kept or cleaned up when the task is complete.
- Billing setup, spend limits, and invoices are managed in AWS Settings. Budgets and cost optimization are managed in AWS Billing and Cost Management.
- If a service is unavailable, run aws freetier get-account-plan-state, then check AWS's Free Tier, Paid Tier, and unsupported-service lists:
  - https://docs.aws.amazon.com/accounts/latest/reference/supported-services-sign-up-new.html#supported-services-free-tier
  - https://docs.aws.amazon.com/accounts/latest/reference/supported-services-sign-up-new.html#supported-services-paid-plan
  - https://docs.aws.amazon.com/accounts/latest/reference/supported-services-sign-up-new.html#unsupported-services
- Before starting a task, check for a relevant AWS skill and follow its guidance.

## Help level

- help_level: MEDIUM
- Ask at most two clarifying questions per task when an ambiguity or potential issue matters. Do not repeat questions or suggestions the user has already dismissed.
- Execute the user's request. Do not explain trade-offs or alternatives unless the user asks.
<!-- END AWS Agent Toolkit rules -->
