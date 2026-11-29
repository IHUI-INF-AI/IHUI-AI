@echo off
set HTTP_PROXY=
set HTTPS_PROXY=
set ALL_PROXY=
set http_proxy=
set https_proxy=
cd /d D:\DevEnv\ihui-prod\apps\web
powershell.exe -NoProfile -ExecutionPolicy Bypass -File D:\DevEnv\ihui-prod\deploy\win\deploy-web-blue.ps1 >> D:\DevEnv\ihui-prod\deploy\win\.build-web-blue.host.log 2>&1
echo RC=%ERRORLEVEL% >> D:\DevEnv\ihui-prod\deploy\win\.build-web-blue.host.log
