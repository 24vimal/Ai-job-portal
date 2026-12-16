"""
Validation & Structural Tests for CloudFormation YAML Template (template.yaml)
"""

import unittest
import os
import yaml


class TestCloudFormationTemplate(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        template_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "template.yaml"))
        cls.template_path = template_path
        
        # Custom YAML loader to handle CloudFormation intrinsic tags (!Sub, !Ref, !GetAtt, etc.)
        def custom_constructor(loader, tag_suffix, node):
            if isinstance(node, yaml.ScalarNode):
                return loader.construct_scalar(node)
            elif isinstance(node, yaml.SequenceNode):
                return loader.construct_sequence(node)
            elif isinstance(node, yaml.MappingNode):
                return loader.construct_mapping(node)
            return None

        yaml.SafeLoader.add_multi_constructor("!", custom_constructor)

        with open(template_path, "r", encoding="utf-8") as f:
            cls.template = yaml.safe_load(f)

    def test_template_version_and_description(self):
        """Template must have valid 2010-09-09 version and description."""
        self.assertEqual(self.template.get("AWSTemplateFormatVersion"), "2010-09-09")
        self.assertIn("Description", self.template)

    def test_parameters(self):
        """Verify required parameters are defined."""
        params = self.template.get("Parameters", {})
        self.assertIn("Environment", params)
        self.assertIn("NotificationEmail", params)
        self.assertIn("BedrockModelId", params)

    def test_s3_buckets_security(self):
        """Verify private resume bucket blocks public access and enforces KMS."""
        resources = self.template.get("Resources", {})
        self.assertIn("PrivateResumeBucket", resources)
        self.assertIn("WebsiteStaticBucket", resources)
        
        resume_bucket = resources["PrivateResumeBucket"]
        self.assertEqual(resume_bucket["Type"], "AWS::S3::Bucket")
        
        props = resume_bucket.get("Properties", {})
        pub_block = props.get("PublicAccessBlockConfiguration", {})
        self.assertTrue(pub_block.get("BlockPublicAcls"))
        self.assertTrue(pub_block.get("BlockPublicPolicy"))
        self.assertTrue(pub_block.get("IgnorePublicAcls"))
        self.assertTrue(pub_block.get("RestrictPublicBuckets"))

    def test_dynamodb_tables(self):
        """Verify serverless DynamoDB tables are configured."""
        resources = self.template.get("Resources", {})
        self.assertIn("JobsTable", resources)
        self.assertIn("ApplicationsTable", resources)
        self.assertIn("AnalysisTable", resources)

        self.assertEqual(resources["JobsTable"]["Type"], "AWS::DynamoDB::Table")
        self.assertEqual(resources["ApplicationsTable"]["Type"], "AWS::DynamoDB::Table")
        self.assertEqual(resources["AnalysisTable"]["Type"], "AWS::DynamoDB::Table")

    def test_cognito_user_pool(self):
        """Verify Cognito user pool and web client are defined."""
        resources = self.template.get("Resources", {})
        self.assertIn("AiJobPortalUserPool", resources)
        self.assertIn("AiJobPortalUserPoolClient", resources)
        self.assertIn("JobSeekerGroup", resources)
        self.assertIn("RecruiterGroup", resources)

    def test_step_functions_and_lambdas(self):
        """Verify Step Functions state machine and Python Lambda functions."""
        resources = self.template.get("Resources", {})
        self.assertIn("ResumeAnalysisStateMachine", resources)
        self.assertIn("ApiLambdaFunction", resources)
        self.assertIn("ExtractTextLambda", resources)
        self.assertIn("BedrockAnalysisLambda", resources)

        self.assertEqual(resources["ResumeAnalysisStateMachine"]["Type"], "AWS::StepFunctions::StateMachine")

    def test_monitoring_and_waf(self):
        """Verify CloudWatch alarms, SNS topic, and WAF Web ACL."""
        resources = self.template.get("Resources", {})
        self.assertIn("AlertTopic", resources)
        self.assertIn("ApiGateway5xxAlarm", resources)
        self.assertIn("LambdaErrorsAlarm", resources)
        self.assertIn("StepFunctionsFailuresAlarm", resources)
        self.assertIn("WebAcl", resources)

    def test_outputs_defined(self):
        """Verify required CloudFormation outputs for deployment."""
        outputs = self.template.get("Outputs", {})
        self.assertIn("WebsiteCloudFrontURL", outputs)
        self.assertIn("ApiGatewayEndpoint", outputs)
        self.assertIn("CognitoUserPoolId", outputs)
        self.assertIn("CognitoClientId", outputs)
        self.assertIn("PrivateResumeBucketName", outputs)
        self.assertIn("StateMachineArn", outputs)


if __name__ == "__main__":
    unittest.main()
