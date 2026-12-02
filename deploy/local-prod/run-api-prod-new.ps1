# 生产 API 启动入口：固定新 AI 世界 API 工作树，交给底层生产启动器。
$ErrorActionPreference = 'Stop'
$env:IHUI_API_ROOT = 'C:\IHUI-AI\.tmp\aiworld-rank-wt\apps\api'
& 'C:\IHUI-AI\deploy\local-prod\run-api-prod.ps1'
exit $LASTEXITCODE
