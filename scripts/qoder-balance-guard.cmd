@echo off
REM qoder pool balance guard - run by IHUI-Qoder-Balance-Guard task (every 30 min, hidden).
REM Reads every qoder account's add-on credits via adapter.getQuota (read-only quota API, no chat cost),
REM unschedules accounts below the threshold and re-schedules ones that recovered. Append-only log.
"C:\Program Files\nodejs\node.exe" "C:\IHUI-AI\node_modules\.pnpm\tsx@4.23.15\node_modules\tsx\dist\cli.mjs" "C:\IHUI-AI\apps\api\scripts\qoder-pool-balance.ts" --apply --threshold 30 >> "C:\IHUI-AI\.ihui-agent\state\qoder-balance-guard.log" 2>&1
