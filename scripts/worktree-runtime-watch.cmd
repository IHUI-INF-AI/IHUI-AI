@echo off
setlocal
cd /d D:\IHUI-AI
if not exist .ihui-agent\state mkdir .ihui-agent\state
"D:\DevEnv\runtimes\node\node.exe" scripts\check-worktree-runtime.mjs --reap-clean --watch-lock >> .ihui-agent\state\worktree-runtime.log 2>&1
exit /b %ERRORLEVEL%
