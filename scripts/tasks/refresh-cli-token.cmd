@echo off
REM IHUI CLI token refresh task payload (rebuilt 2026-12-11).
REM Old payload lived in .ihui-agent\tmp and vanished with tmp cleanup; its mint/install
REM scripts were gone too, so the task failed weekly (Last Result=1) and the stored apiKey
REM had already expired (401). Now: mint from apps/ai-service/.env JWT_SECRET, then verify
REM through /api/auth/info. Local only, no external cost. ASCII only: cmd parses by OEM codepage.
setlocal
set "IHUI_SETTINGS_PATH=C:\Users\Administrator\.ihui\settings.json"
set "IHUI_API_URL=http://127.0.0.1:8802"
set "LOG=D:\IHUI-AI\.ihui-agent\state\refresh-cli-token.log"
if not exist "D:\IHUI-AI\.ihui-agent\state" mkdir "D:\IHUI-AI\.ihui-agent\state"
echo [%date% %time%] refresh-cli-token start>>"%LOG%"
"D:\DevEnv\runtimes\node22-lts\node.exe" "D:\IHUI-AI\scripts\mint-cli-token.mjs" --ttl-days 30>>"%LOG%" 2>&1
set "MINT_RC=%ERRORLEVEL%"
if not "%MINT_RC%"=="0" (
  echo [%date% %time%] mint-cli-token rc=%MINT_RC%>>"%LOG%"
  exit /b %MINT_RC%
)
"D:\DevEnv\runtimes\node22-lts\node.exe" "D:\IHUI-AI\scripts\refresh-cli-token.mjs">>"%LOG%" 2>&1
set "RC=%ERRORLEVEL%"
echo [%date% %time%] refresh-cli-token rc=%RC%>>"%LOG%"
exit /b %RC%
