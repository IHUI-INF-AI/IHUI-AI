@echo off
cd /d D:\DevEnv\ihui-prod
"C:\Program Files\PowerShell\7\pwsh.exe" -NoProfile -ExecutionPolicy Bypass -File "D:\DevEnv\ihui-prod\deploy\win\ihui-deploy.ps1" -deployLatest > "D:\DevEnv\ihui-prod\deploy\win\manual-deploy2.log" 2>&1
