$ErrorActionPreference = 'Continue'
'---PROCS---'
Get-WmiObject Win32_Process | Where-Object { $_.Name -match 'node|python' } | Select-Object ProcessId,Name,CommandLine | Format-List
'---NET---'
netstat -ano | findstr '8801 8802 8803'
'---WEBNEXT---'
dir 'D:\DevEnv\ihui-prod\apps\web\.next' | Select-Object -First 6 Name,LastWriteTime
'---REL---'
dir 'D:\DevEnv\ihui-prod\.releases' -ErrorAction SilentlyContinue | Select-Object -Last 5 Name,LastWriteTime
'---STATUS---'
Set-Location 'D:\DevEnv\ihui-prod'; git status --short | Select-Object -First 12
