@echo off
REM IHUI CLI token refresh task payload (rebuilt 2026-12-26: repo-root relative, no D: assumptions).
REM Mint from apps/ai-service/.env JWT_SECRET via local API, then verify /api/auth/info.
REM Local only, no external cost. ASCII only: cmd parses by OEM codepage.
setlocal
for %%I in ("%~dp0..\..") do set "REPO_ROOT=%%~fI"
for %%I in ("%REPO_ROOT%\..") do set "DEVENV_ROOT=%%~fI"
set "NODE=%DEVENV_ROOT%\runtimes\node22-lts\node.exe"
if not exist "%NODE%" set "NODE=C:\DevEnv\runtimes\node22-lts\node.exe"
set "IHUI_API_URL=http://127.0.0.1:8802"
set "SETTINGS="
for /d %%D in (C:\Users\*) do if exist "%%~fD\.ihui\settings.json" if not defined SETTINGS set "SETTINGS=%%~fD\.ihui\settings.json"
if not defined SETTINGS set "SETTINGS=%USERPROFILE%\.ihui\settings.json"
set "IHUI_SETTINGS_PATH=%SETTINGS%"
set "STATE_DIR=%REPO_ROOT%\.ihui-agent\state"
if not exist "%STATE_DIR%" mkdir "%STATE_DIR%"
set "LOG=%STATE_DIR%\refresh-cli-token.log"
if not exist "%NODE%" (
  echo [%date% %time%] node missing: %NODE%>>"%LOG%"
  exit /b 1
)
echo [%date% %time%] refresh-cli-token start>>"%LOG%"
"%NODE%" "%REPO_ROOT%\scripts\mint-cli-token.mjs" --ttl-days 30>>"%LOG%" 2>&1
set "MINT_RC=%ERRORLEVEL%"
if not "%MINT_RC%"=="0" (
  >>"%LOG%" echo [%date% %time%] mint-cli-token rc=%MINT_RC%
  exit /b %MINT_RC%
)
"%NODE%" "%REPO_ROOT%\scripts\refresh-cli-token.mjs">>"%LOG%" 2>&1
set "RC=%ERRORLEVEL%"
>>"%LOG%" echo [%date% %time%] refresh-cli-token rc=%RC%
exit /b %RC%