@echo off
set HTTP_PROXY=
set HTTPS_PROXY=
set ALL_PROXY=
set http_proxy=
set https_proxy=
cd /d D:\DevEnv\ihui-prod
powershell.exe -NoProfile -ExecutionPolicy Bypass -File D:\DevEnv\ihui-prod\deploy\win\ihui-deploy.ps1 -deployLatest > D:\DevEnv\ihui-prod\deploy\win\.start-orch-deploy2.out.log 2>&1
echo RC=%ERRORLEVEL% >> D:\DevEnv\ihui-prod\deploy\win\.start-orch-deploy2.out.log
