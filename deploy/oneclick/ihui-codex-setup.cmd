@echo off
chcp 65001 >nul
title IHUI AI - Codex Setup
setlocal
if "%TEMP%"=="" set "TEMP=%USERPROFILE%\AppData\Local\Temp"
set "PS1=%TEMP%\ihui-codex-setup.ps1"

echo.
echo  ================================================
echo    IHUI AI  -  One-click Codex Setup
echo  ================================================
echo.

where powershell >nul 2>nul
if errorlevel 1 (
  echo  [ERROR] Windows PowerShell not found.
  pause
  exit /b 1
)

echo  Downloading installer, please wait ...
powershell -NoProfile -ExecutionPolicy Bypass -Command "try { Invoke-WebRequest -Uri 'https://www.aizhs.top/downloads/ihui-codex-setup.ps1' -OutFile '%PS1%' -UseBasicParsing -TimeoutSec 90 } catch { Write-Host ('Download failed: ' + $_.Exception.Message) -ForegroundColor Red; exit 1 }"
if errorlevel 1 (
  echo.
  echo  [ERROR] Cannot download the installer. Please check your network.
  echo          You can also open: https://www.aizhs.top/docs/manual/developer-access
  pause
  exit /b 1
)

powershell -NoProfile -ExecutionPolicy Bypass -File "%PS1%"

if errorlevel 1 (
  echo.
  echo  [ERROR] Setup did not finish. Please send a screenshot to support.
  pause
)
endlocal
