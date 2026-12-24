@echo off
setlocal
chcp 65001 >nul
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-sync.ps1" %*
if errorlevel 1 (
  echo.
  echo Startup failed. Check the message above.
  pause
  exit /b 1
)
exit /b 0
