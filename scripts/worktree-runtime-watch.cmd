@echo off
setlocal
cd /d "%~dp0.."
if not exist .ihui-agent\state mkdir .ihui-agent\state
"C:\Program Files\nodejs\node.exe" scripts\check-worktree-runtime.mjs --reap-clean --watch-lock >> .ihui-agent\state\worktree-runtime.log 2>&1
exit /b %ERRORLEVEL%
