@echo off
chcp 65001 >nul
cd /d "%~dp0"
set "PS_EXE=powershell.exe"
if exist "%ProgramFiles%\PowerShell\7\pwsh.exe" set "PS_EXE=%ProgramFiles%\PowerShell\7\pwsh.exe"
"%PS_EXE%" -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\remote-host-start.ps1" %*
if errorlevel 1 pause