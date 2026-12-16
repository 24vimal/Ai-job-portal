@echo off
echo ========================================================
echo   AI JOB PORTAL - AWS CLOUDFORMATION 1-CLICK DEPLOY
echo ========================================================
echo.
set /p STACK_NAME="Enter Stack Name [default: ai-job-portal-stack]: "
if "%STACK_NAME%"=="" set STACK_NAME=ai-job-portal-stack

set /p AWS_REGION="Enter AWS Region [default: us-east-1]: "
if "%AWS_REGION%"=="" set AWS_REGION=us-east-1

set /p EMAIL="Enter your Email for SNS Alerts: "

echo.
echo Deploying CloudFormation stack %STACK_NAME% in region %AWS_REGION%...
echo.

aws cloudformation deploy ^
  --template-file template.yaml ^
  --stack-name %STACK_NAME% ^
  --region %AWS_REGION% ^
  --capabilities CAPABILITY_NAMED_IAM ^
  --parameter-overrides NotificationEmail=%EMAIL%

if %errorlevel% equ 0 (
    echo.
    echo Stack deployed successfully!
    echo Retrieving stack outputs...
    aws cloudformation describe-stacks --stack-name %STACK_NAME% --region %AWS_REGION% --query "Stacks[0].Outputs" --output table
) else (
    echo.
    echo Deployment encountered an issue. Ensure your AWS credentials are set up using 'aws configure'.
)

pause
