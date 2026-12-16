@echo off
echo ========================================================
echo   AI JOB PORTAL - PACKAGE ^& TEST
echo ========================================================
echo.
echo [1/2] Running Automated Unit Tests...
python -m unittest discover -s tests -p "test_*.py" -v
if %errorlevel% neq 0 (
    echo [ERROR] Tests failed!
    pause
    exit /b %errorlevel%
)

echo.
echo [2/2] Packaging Lambda ZIP files and dependencies into dist/...
python scripts\package_lambdas.py

echo.
echo ========================================================
echo   ALL BUILD PHASES COMPLETED SUCCESSFULLY!
echo ========================================================
echo - Lambda Packages: dist\api_handler.zip, etc.
echo - Frontend: frontend\index.html, styles.css, app.js
echo - CloudFormation: template.yaml
echo - Manual deployment guide: docs\AWS-MANUAL-HANDOFF.md
echo ========================================================
pause
