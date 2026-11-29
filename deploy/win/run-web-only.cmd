@echo off
set HTTP_PROXY=
set HTTPS_PROXY=
set ALL_PROXY=
set http_proxy=
set https_proxy=
set PATH=D:\DevEnv\runtimes\node;D:\DevEnv\tools\npm-global;%PATH%
set NEXT_TELEMETRY_DISABLED=1
cd /d D:\DevEnv\ihui-prod
powershell.exe -NoProfile -ExecutionPolicy Bypass -File D:\DevEnv\ihui-prod\deploy\win\deploy-web-only.ps1 >> D:\DevEnv\ihui-prod\deploy\win\.deploy-web-only.host.log 2>&1
echo [%TIME%] RC=%ERRORLEVEL% >> D:\DevEnv\ihui-prod\deploy\win\.deploy-web-only.host.log
