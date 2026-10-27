@echo off
rem Starts the ADB bridge for the Dev Container. Run it on Windows, not inside
rem the container, and keep the window open while you use the phone.

cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 (
  py -3 bridge.py %*
) else (
  python bridge.py %*
)
pause
