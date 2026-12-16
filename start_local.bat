@echo off
echo ========================================================
echo   STARTING AI JOB PORTAL LOCAL DEMO SERVER
echo ========================================================
echo.
echo Server running at: http://localhost:8000
echo Press Ctrl+C to stop the server.
echo.
start http://localhost:8000
python local_server.py
pause
