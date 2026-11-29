@echo off
echo.
echo  =============================================
echo   GitBuddy CodeReview AI - Dev Starter
echo  =============================================
echo.
echo  Yeh script automatically:
echo    - ngrok start karega
echo    - GitHub webhook update karega
echo    - Django server start karega
echo.
cd /d "%~dp0"
if exist "backend\venv\Scripts\python.exe" (
    backend\venv\Scripts\python.exe start_dev.py
) else (
    python start_dev.py
)
pause
