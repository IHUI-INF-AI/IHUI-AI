@echo off
setlocal
REM qoder pool balance guard - normally scheduled by pool-local-agent (qoder-balance-guard leg, every 30 min);
REM can also be launched by hand through scripts\qoder-balance-guard-hidden.vbs.
REM 2027-01-01: repo root is derived from this script's own location - the old hard-coded C:\IHUI-AI path
REM was dead on this host (only an empty anchor dir remains there).
REM Reads every qoder account's add-on credits via adapter.getQuota (read-only quota API, no chat cost),
REM unschedules accounts below the threshold and re-schedules ones that recovered. Append-only log.
for %%I in ("%~dp0..") do set "ROOT=%%~fI"
"C:\Program Files\nodejs\node.exe" "%ROOT%\apps\api\node_modules\tsx\dist\cli.mjs" "%ROOT%\apps\api\scripts\qoder-pool-balance.ts" --apply --threshold 30 >> "%ROOT%\.ihui-agent\state\qoder-balance-guard.log" 2>&1
