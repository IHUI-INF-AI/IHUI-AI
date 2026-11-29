@echo off
set HTTP_PROXY=
set HTTPS_PROXY=
set ALL_PROXY=
set http_proxy=
set https_proxy=
set PATH=D:\DevEnv\runtimes\node;D:\DevEnv\tools\npm-global;%PATH%
set NEXT_TELEMETRY_DISABLED=1
cd /d D:\DevEnv\ihui-prod
echo [%TIME%] install start >> D:\DevEnv\ihui-prod\deploy\win\.install-web-blue.log
D:\DevEnv\runtimes\node\node.exe D:\DevEnv\tools\npm-global\node_modules\pnpm\bin\pnpm.mjs install --frozen-lockfile --config.confirm-modules-purge=false >> D:\DevEnv\ihui-prod\deploy\win\.install-web-blue.log 2>&1
if errorlevel 1 (
  echo [%TIME%] install FAIL rc=%ERRORLEVEL% >> D:\DevEnv\ihui-prod\deploy\win\.install-web-blue.log
  exit /b 1
)
echo [%TIME%] install OK >> D:\DevEnv\ihui-prod\deploy\win\.install-web-blue.log
powershell.exe -NoProfile -ExecutionPolicy Bypass -File D:\DevEnv\ihui-prod\deploy\win\deploy-web-blue.ps1 >> D:\DevEnv\ihui-prod\deploy\win\.build-web-blue.host.log 2>&1
echo [%TIME%] build/switch RC=%ERRORLEVEL% >> D:\DevEnv\ihui-prod\deploy\win\.install-web-blue.log
