@echo off
rem WorkBuddy one-click account switch (desktop double-click entry).
rem No args  -> prune stale local snapshots -> close client -> pick local account -> switch auth + swap sessions -> relaunch.
rem With args -> passthrough to relay:switch-oneclick (e.g. --to <snapshot> for a dry run).
rem All Chinese output comes from relay-account-switch.ts; this shell stays ASCII-only.
rem 2026-12-29 isolation: pool snapshot sync is retired. Never export pool credentials to the client snapshot dir.
rem Snapshot prune is non-blocking: each run keeps only the latest snapshot per accountId, moving superseded ones into .pruned/ (recoverable); it never aborts switching.
chcp 65001 >nul
cd /d "%~dp0.."
if "%~1"=="" (
  call pnpm relay:snapshot-prune --apply
  call pnpm relay:switch-oneclick --apply --close-client --restart-client
) else (
  call pnpm relay:switch-oneclick %*
)
set "RC=%ERRORLEVEL%"
echo.
pause
exit /b %RC%
