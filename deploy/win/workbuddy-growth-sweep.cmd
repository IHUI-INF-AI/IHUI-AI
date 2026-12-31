@echo off
REM WorkBuddy account-pool zero-touch sweep:
REM   daily check-in -> claim items the server already judged "completed"
REM   -> report subscribe-task relation and growth profile, as one JSON object.
REM Idempotent. Log: .ihui-agent\state\workbuddy-sweep.log
REM Carrier: scheduled task "IHUI WorkBuddy Growth Sweep" (every 6 hours).
REM NOTE: keep this file ASCII-only. cmd.exe parses .cmd with the OEM codepage
REM (936 on this box), so UTF-8 Chinese comments get mis-read as commands.
REM This file lives in deploy\win\ -> repo root is TWO levels up, not three.
cd /d "%~dp0..\.."
if not exist ".ihui-agent\state" mkdir ".ihui-agent\state"
set "RC=0"
REM Step 1: refresh the pool's access-only credential cache into the isolated growth
REM   directory (~/.ihui/workbuddy-growth), never into the client snapshot library.
REM   It contains access tokens only (no refresh token), so pool and client stay isolated.
node scripts\workbuddy-pool-info-export.mjs >> ".ihui-agent\state\workbuddy-sweep.log" 2>&1
if errorlevel 1 (
  echo [workbuddy-growth-sweep] step1 export FAILED >> ".ihui-agent\state\workbuddy-sweep.log"
  set "RC=1"
)
REM Step 2: daily check-in + claim the items the server already judged "completed".
node scripts\workbuddy-growth-sweep.mjs --json >> ".ihui-agent\state\workbuddy-sweep.log" 2>&1
if errorlevel 1 (
  echo [workbuddy-growth-sweep] step2 sweep FAILED >> ".ihui-agent\state\workbuddy-sweep.log"
  set "RC=1"
)
exit /b %RC%
