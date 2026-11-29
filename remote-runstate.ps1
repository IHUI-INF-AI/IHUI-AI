$ErrorActionPreference = 'Continue'
'---RUN---'
dir 'D:\DevEnv\ihui-prod\deploy\run' | Select-Object Name,Length,LastWriteTime
'---WEBSTATE---'
Get-Content 'D:\DevEnv\ihui-prod\deploy\run\web-bluegreen.json' -ErrorAction SilentlyContinue
'---APISTATE---'
Get-Content 'D:\DevEnv\ihui-prod\deploy\run\api-bluegreen.json' -ErrorAction SilentlyContinue
'---WEBROUTER-ENV---'
Get-Content 'D:\DevEnv\ihui-prod\deploy\run\web-router.env' -ErrorAction SilentlyContinue
'---TASKS---'
schtasks /query /fo LIST | findstr /i "ihui web api start"
