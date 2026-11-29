$ErrorActionPreference = 'Continue'
Set-Location 'D:\DevEnv\ihui-prod'
git log -1 --format='%h %ci %s'
'---START-EXEC---'
Test-Path 'packages\shared\src\capabilities\start-execution.ts'
'---COMMANDBAR---'
Select-String -Path 'apps\web\src\components\start\start-command-bar.tsx' -Pattern 'start-execution|prepare-draft|start-execution-result' | Select-Object -First 8 | ForEach-Object { $_.Line.Trim() }
'---AI-CONTENT---'
Select-String -Path 'apps\ai-service\app\tools\content_tools.py' -Pattern '续写|补字数|within_range' | Select-Object -First 5 | ForEach-Object { $_.Line.Trim() }
'---BUILDID---'
Get-Content 'apps\web\.next\BUILD_ID' -ErrorAction SilentlyContinue
'---PROCS---'
Get-NetTCPConnection -State Listen | Where-Object { $_.LocalPort -in 8801,8802,8803 } | Select-Object LocalAddress,LocalPort,OwningProcess | Format-Table -AutoSize
