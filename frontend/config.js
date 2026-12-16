/*
 * Deployment values are public identifiers, not secrets.
 * After the CloudFormation stack deploys, replace the three placeholders below
 * with ApiGatewayEndpoint, CognitoHostedUIDomain, and CognitoClientId outputs.
 * Keep this file in the frontend folder when uploading the site to S3.
 */
window.APP_CONFIG = Object.freeze({
  apiBaseUrl: "https://t68gm92pma.execute-api.us-east-1.amazonaws.com",
  cognitoDomain: "https://ai-job-portal-741796256149-production-us-east-1.auth.us-east-1.amazoncognito.com",
  cognitoClientId: "asgqda9m8ibr75mmoqmo5k4nc"
});
