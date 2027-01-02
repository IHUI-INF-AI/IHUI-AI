# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

#requires -Version 5.1
<#
.SYNOPSIS
  IHUI NSSM 服务配置对账器：36 个 NSSM 托管服务以本脚本内 $catalog 为唯一真相源。

.DESCRIPTION
  解决两类债（2026-12-27 李总同意执行）：
    1. 服务定义只散落在各机注册表与旧脚本里，机器重装/换盘后建不出来；
    2. nssm.exe 2.24 在无控制台隐藏会话里调用未识别子命令会弹帮助窗并挂住会话（实测 nssm dump 弹窗）。

  用法：
    pwsh -NoProfile -File deploy/win/nssm-service-reconcile.ps1            # 默认 -Verify：只读体检（无需管理员）
    pwsh -NoProfile -File deploy/win/nssm-service-reconcile.ps1 -Verify
    pwsh -NoProfile -File deploy/win/nssm-service-reconcile.ps1 -Verify -Json
    pwsh -NoProfile -File deploy/win/nssm-service-reconcile.ps1 -Apply     # 需管理员：缺失即 sc.exe create 幂等建服，漂移项收敛；不启动/停止任何服务

  设计口径：
    - 所有配置读写只走 sc.exe 或注册表 HKLM:\SYSTEM\CurrentControlSet\Services\<服务名>；
      脚本内不调用 nssm.exe 的任何子命令（查询配置也不例外），杜绝隐藏会话弹窗。
    - 服务定义统一使用 ${REPO_ROOT}（本脚本上两级仓库根）与 ${DEVENV_ROOT}（仓库根上级 DevEnv）占位符，换盘不漂。
    - NSSM 二进制统一为 ${DEVENV_ROOT}\tools\nssm\nssm-2.24\win64\nssm.exe（2026-12-27 统一，不再使用 System32 副本）。
    - 日志轮转口径：Auto 且重定向了日志的服务统一 AppRotateFiles=1 且 AppRotateOnline=1；
      常规 10MB/份，web 蓝绿 50MB/份，Direct-Gateway 5MB/份。
    - IHUI-Direct-Gateway 的 direct-gateway.mjs 自 2026-12-17 起为 0 字节，属遗留死服务：清单里已降级为 Manual。
    - 修改本清单后先 -Verify 看差异，再提权 -Apply；Apply 不会启动/停止任何服务（重启用 Start-Service 或部署环按需执行）。
#>
[CmdletBinding()]
param(
  [switch]$Verify,
  [switch]$Apply,
  [switch]$Json
)

$ErrorActionPreference = 'Stop'
if ($Apply -and $Verify) { Write-Error '不能同时给 -Verify 与 -Apply'; exit 2 }

$RepoRoot = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\..')).Path
$RepoParent = Split-Path -Parent $RepoRoot
if ((Split-Path -Leaf $RepoParent) -ieq 'DevEnv') { $DevEnvRoot = $RepoParent }
else { $DevEnvRoot = Join-Path $RepoParent 'DevEnv' }
. (Join-Path $RepoRoot 'scripts\lib\nssm-path.ps1')
$NssmExe = Get-IhuiNssmExePath -RepoRoot $RepoRoot

function Expand-CatalogText {
  param([string]$Text)
  if ($null -eq $Text) { return '' }
  return $Text.Replace('${REPO_ROOT}', $RepoRoot).Replace('${DEVENV_ROOT}', $DevEnvRoot).Replace('${API_DATABASE_URL_SSLMODE_DISABLE}', (Get-ApiDatabaseDsnForExporter))
}

# PG 导出器的 DATA_SOURCE_NAME 只活在机器上(含库密码,不入仓),真值唯一来源是 apps/api/.env 的
# DATABASE_URL(与 API 连的同一处);本机 PG 未开 SSL,必须补 sslmode=disable,否则导出器报
# "SSL is not enabled on the server" 连不上 ⇒ pg_up=0、pg_query_max_duration_seconds 整片缺席。
$script:ApiDsnForExporterCache = $null
function Get-ApiDatabaseDsnForExporter {
  if ($null -ne $script:ApiDsnForExporterCache) { return $script:ApiDsnForExporterCache }
  $envFile = Join-Path $RepoRoot 'apps\api\.env'
  $dsn = ''
  if (Test-Path -LiteralPath $envFile) {
    $line = Get-Content -LiteralPath $envFile -Encoding UTF8 | Where-Object { $_ -match '^DATABASE_URL=' } | Select-Object -First 1
    if ($line) { $dsn = $line.Substring($line.IndexOf('=') + 1).Trim().Trim('"').Trim("'") }
  }
  if ($dsn) {
    $sep = if ($dsn.Contains('?')) { '&' } else { '?' }
    $dsn = $dsn + $sep + 'sslmode=disable'
  }
  $script:ApiDsnForExporterCache = $dsn
  return $dsn
}

# ── 服务定义清单（单一真相源；每个服务名用 $svc = 单独一行声明，服务对账门据此识别建服源）
$catalog = [ordered]@{}
  $svc = 'IHUI-AI-FRONT'
  $catalog[$svc] = @{
    start = 'Auto'; application = '${DEVENV_ROOT}\runtimes\node\node.exe'; appParameters = '${REPO_ROOT}\deploy\win\ihui-ai-front.mjs'; appDirectory = '${REPO_ROOT}\deploy\win'
    appStdout = '${REPO_ROOT}\logs\ai-front.log'; appStderr = '${REPO_ROOT}\logs\ai-front.err'
    appExit = 'Restart'
    restartDelay = 2000; stopConsole = 5000; priority = 128; rotateFiles = 1; rotateOnline = 1; rotateBytes = 10485760
    env = @(
      'IHUI_AI_FRONT_LISTEN=127.0.0.1:8803'
      'IHUI_AI_FRONT_BACKEND=127.0.0.1:8813'
    )
  }
  $svc = 'IHUI-AI-SERVICE'
  $catalog[$svc] = @{
    start = 'Auto'; application = 'C:\windows\System32\WindowsPowerShell\v1.0\powershell.exe'; appParameters = '-NoProfile -ExecutionPolicy Bypass -File ${REPO_ROOT}\deploy\prod-bundle\svc\run-ai.ps1'; appDirectory = '${REPO_ROOT}\apps\ai-service'
    appStdout = '${DEVENV_ROOT}\logs\svc-ai-nssm.log'; appStderr = '${DEVENV_ROOT}\logs\svc-ai-nssm-err.log'
    appExit = 'Restart'
    rotateFiles = 1; rotateOnline = 1; rotateBytes = 10485760
  }
  $svc = 'ihui-alert-bridge'
  $catalog[$svc] = @{
    start = 'Manual'; application = '${DEVENV_ROOT}\runtimes\node\node.exe'; appParameters = '${REPO_ROOT}\deploy\prod-bundle\alert-webhook-bridge.cjs'; appDirectory = '${REPO_ROOT}\deploy\prod-bundle'
    appExit = 'Restart'
  }
  $svc = 'ihui-alertmanager'
  $catalog[$svc] = @{
    start = 'Manual'; application = '${DEVENV_ROOT}\monitor\alertmanager\alertmanager-0.34.0.windows-amd64\alertmanager.exe'; appParameters = '--config.file=${DEVENV_ROOT}\monitor\alertmanager\alertmanager.yml --web.listen-address=127.0.0.1:9093 --cluster.listen-address='; appDirectory = '${DEVENV_ROOT}\monitor\alertmanager\alertmanager-0.34.0.windows-amd64'
    appExit = 'Restart'
  }
  $svc = 'IHUI-API-BLUE'
  $catalog[$svc] = @{
    start = 'Auto'; application = 'C:\windows\System32\WindowsPowerShell\v1.0\powershell.exe'; appParameters = '-NoProfile -ExecutionPolicy Bypass -File ${REPO_ROOT}\deploy\prod-bundle\svc\run-api-blue.ps1'; appDirectory = '${REPO_ROOT}\apps\api'
    depends = 'IHUI-PG'
    appStdout = '${DEVENV_ROOT}\logs\api-blue-nssm.log'; appStderr = '${DEVENV_ROOT}\logs\api-blue-nssm.err.log'
    appExit = 'Restart'
    rotateFiles = 1; rotateOnline = 1; rotateBytes = 10485760
    priority = 128
  }
  $svc = 'IHUI-API-GREEN'
  $catalog[$svc] = @{
    start = 'Auto'; application = 'C:\windows\System32\WindowsPowerShell\v1.0\powershell.exe'; appParameters = '-NoProfile -ExecutionPolicy Bypass -File "${REPO_ROOT}\deploy\prod-bundle\svc\run-api-green.ps1"'; appDirectory = '${REPO_ROOT}\apps\api'
    appStdout = '${DEVENV_ROOT}\logs\api-green-nssm.log'; appStderr = '${DEVENV_ROOT}\logs\api-green-nssm.err.log'
    appExit = 'Restart'
    rotateFiles = 1; rotateOnline = 1; rotateBytes = 10485760
    priority = 128
  }
  $svc = 'IHUI-API-ROUTER'
  $catalog[$svc] = @{
    start = 'Auto'; application = '${DEVENV_ROOT}\runtimes\node\node.exe'; appParameters = '${REPO_ROOT}\deploy\win\ihui-router-supervisor.mjs'; appDirectory = '${REPO_ROOT}\deploy\win'
    appStdout = '${DEVENV_ROOT}\logs\api-router-nssm.log'; appStderr = '${DEVENV_ROOT}\logs\api-router-nssm.err.log'
    appExit = 'Restart'
    rotateFiles = 1; rotateOnline = 1; rotateBytes = 10485760
    priority = 128
    env = @('IHUI_API_BG_STATE=${REPO_ROOT}\deploy\run\api-bluegreen.json')
  }
  $svc = 'IHUI-API-WATCHDOG'
  $catalog[$svc] = @{
    start = 'Manual'; application = 'C:\windows\System32\WindowsPowerShell\v1.0\powershell.exe'; appParameters = '-NoProfile -ExecutionPolicy Bypass -File "${REPO_ROOT}\deploy\win\ihui-api-watchdog.ps1"'; appDirectory = '${REPO_ROOT}\deploy\win'
    appExit = 'Restart'
  }
  $svc = 'IHUI-DEPLOYLOOP'
  $catalog[$svc] = @{
    start = 'Auto'; application = 'C:\Program Files\PowerShell\7\pwsh.exe'; appParameters = '-NoProfile -ExecutionPolicy Bypass -File "${REPO_ROOT}\deploy\win\ihui-deploy-loop.ps1" -Daemon'; appDirectory = '${REPO_ROOT}'
    appExit = 'Restart'
  }
  $svc = 'IHUI-DEPLOYLOOP-WATCH'
  $catalog[$svc] = @{
    start = 'Auto'; application = 'C:\Program Files\PowerShell\7\pwsh.exe'; appParameters = '-NoProfile -ExecutionPolicy Bypass -File "${REPO_ROOT}\scripts\ops\watch-deployloop.ps1"'; appDirectory = '${REPO_ROOT}'
    appExit = 'Restart'
  }
  $svc = 'IHUI-Direct-Gateway'
  $catalog[$svc] = @{
    start = 'Manual'; application = 'C:\Program Files\nodejs\node.exe'; appParameters = 'C:\ProgramData\ihui-direct\direct-gateway.mjs'; appDirectory = 'C:\ProgramData\ihui-direct'
    appStdout = 'C:\ProgramData\ihui-direct\service.out.log'; appStderr = 'C:\ProgramData\ihui-direct\service.err.log'
    appExit = 'Restart'
    restartDelay = 3000; rotateFiles = 1; rotateBytes = 5242880
  }
  $svc = 'IHUI-EDGE-8804'
  $catalog[$svc] = @{
    start = 'Manual'; application = '${DEVENV_ROOT}\runtimes\node22-lts\node.exe'; appParameters = '${REPO_ROOT}\deploy\win\edge-8804-proxy.mjs'; appDirectory = '${REPO_ROOT}\deploy\win'
    appExit = 'Restart'
  }
  $svc = 'IHUI-EDGE-FRONT'
  $catalog[$svc] = @{
    start = 'Auto'; application = '${DEVENV_ROOT}\runtimes\node\node.exe'; appParameters = '${REPO_ROOT}\deploy\win\ihui-edge-front.mjs'; appDirectory = '${REPO_ROOT}\deploy\win'
    appStdout = '${REPO_ROOT}\logs\edge-front.log'; appStderr = '${REPO_ROOT}\logs\edge-front.err'
    appExit = 'Restart'
    restartDelay = 2000; stopConsole = 5000; priority = 128; rotateFiles = 1; rotateOnline = 1; rotateBytes = 10485760
    env = @(
      'IHUI_EDGE_FRONT_LISTEN=127.0.0.1:443,::1:443'
      'IHUI_EDGE_FRONT_BACKENDS=127.0.0.1:1443,192.168.1.37:8443'
    )
  }
  $svc = 'IHUI-Firewall-Watchdog'
  $catalog[$svc] = @{
    start = 'Manual'; application = 'C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe'; appParameters = '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File ${REPO_ROOT}\deploy\win\ihui-firewall-watchdog.ps1'; appDirectory = 'C:\Windows\System32\WindowsPowerShell\v1.0'
    appExit = 'Restart'
  }
  $svc = 'IHUI-GIT-GUARD'
  $catalog[$svc] = @{
    start = 'Auto'; application = '${DEVENV_ROOT}\runtimes\node22-lts\node.exe'; appParameters = '${REPO_ROOT}\scripts\git-guardian.mjs --daemon'; appDirectory = '${REPO_ROOT}'
    # 2027-01-02:LocalSystem 服务继承的系统 PATH 不含用户级 npm 全局目录,守护派生的 heal-stale-dist 调 `pnpm` 报"不是内部或外部命令" ⇒ 过期 dist 永远自愈不了。这里按本机实际值补 PATH(系统 PATH + 用户 npm 全局目录)。
    appExit = 'Restart'
    env = @('PATH=C:\Program Files\OpenSSH\;C:\Program Files\PowerShell\7;C:\WINDOWS\system32;C:\WINDOWS;C:\WINDOWS\System32\Wbem;C:\WINDOWS\System32\WindowsPowerShell\v1.0\;C:\WINDOWS\System32\OpenSSH\;C:\Program Files\Git\cmd;C:\Program Files\nodejs\;C:\Program Files\dotnet\;C:\Users\admin\AppData\Roaming\npm')
  }
  $svc = 'IHUI-GUARD-PACEMAKER'
  $catalog[$svc] = @{
    start = 'Manual'; application = '${DEVENV_ROOT}\runtimes\node22-lts\node.exe'; appParameters = '${REPO_ROOT}\scripts\guardian-pacemaker.mjs --loop --interval=60 --no-sync'; appDirectory = '${REPO_ROOT}'
    appExit = 'Restart'
  }
  $svc = 'IHUI-IMAGE-CDN'
  $catalog[$svc] = @{
    start = 'Auto'; application = '${DEVENV_ROOT}\runtimes\node\node.exe'; appParameters = '"${REPO_ROOT}\deploy\cdn-server.js" --root "${REPO_ROOT}\deploy\server-root" --http-port 80 --host 127.0.0.1'; appDirectory = '${REPO_ROOT}'
    appStdout = '${REPO_ROOT}\logs\svc-imagecdn-nssm.log'; appStderr = '${REPO_ROOT}\logs\svc-imagecdn-nssm-err.log'
    appExit = 'Restart'
    restartDelay = 5000; priority = 128; rotateFiles = 1; rotateOnline = 1; rotateBytes = 10485760
  }
  $svc = 'IHUI-ISOBUILD2'
  $catalog[$svc] = @{
    start = 'Manual'; application = 'C:\Program Files\PowerShell\7\pwsh.exe'; appParameters = '-NoProfile -ExecutionPolicy Bypass -File ${DEVENV_ROOT}\ihui-jobs\build-all-and-deploy.ps1'; appDirectory = '${DEVENV_ROOT}\ihui-jobs'
    appExit = 'Restart'
  }
  $svc = 'IHUI-LOCAL-EDGE'
  $catalog[$svc] = @{
    start = 'Auto'; application = '${DEVENV_ROOT}\runtimes\node\node.exe'; appParameters = '${REPO_ROOT}\deploy\win\ihui-local-edge.mjs'; appDirectory = '${REPO_ROOT}\deploy\win'
    appStdout = '${REPO_ROOT}\deploy\win\local-edge\local-edge.log'; appStderr = '${REPO_ROOT}\deploy\win\local-edge\local-edge.log.err'
    appExit = 'Restart'
    restartDelay = 2000; stopConsole = 45000; priority = 128; rotateFiles = 1; rotateOnline = 1; rotateBytes = 10485760
    env = @('IHUI_LOCAL_EDGE_PORT=1443')
  }
  $svc = 'IHUI-LOGIN-WATCH'
  $catalog[$svc] = @{
    start = 'Manual'; application = '${DEVENV_ROOT}\runtimes\node22-lts\node.exe'; appParameters = '${REPO_ROOT}\scripts\ops\login-watch.mjs'; appDirectory = '${REPO_ROOT}\scripts\ops'
    appExit = 'Restart'
  }
  $svc = 'ihui-loki'
  $catalog[$svc] = @{
    start = 'Auto'; application = '${DEVENV_ROOT}\monitor\loki\loki-windows-amd64.exe'; appParameters = '--config.file=${DEVENV_ROOT}\monitor\loki\loki-config.yml'; appDirectory = '${DEVENV_ROOT}\monitor\loki'
    appExit = 'Restart'
  }
  $svc = 'IHUI-MONITOR'
  $catalog[$svc] = @{
    start = 'Manual'; application = 'C:\windows\System32\WindowsPowerShell\v1.0\powershell.exe'; appParameters = '-NoProfile -ExecutionPolicy Bypass -File ${REPO_ROOT}\deploy\prod-bundle\monitor.ps1'; appDirectory = '${REPO_ROOT}\deploy\prod-bundle'
    appExit = 'Restart'
  }
  $svc = 'ihui-pg-exporter'
  $catalog[$svc] = @{
    start = 'Auto'; application = '${DEVENV_ROOT}\monitor\bin\postgres_exporter.exe'; appParameters = '--web.listen-address=127.0.0.1:9187 --no-collector.wal --extend.query-path=${REPO_ROOT}\monitoring\postgres-exporter\queries.yml --no-collector.stat_user_tables --no-collector.database'; appDirectory = '${DEVENV_ROOT}\monitor\bin'
    appExit = 'Restart'
    env = @('DATA_SOURCE_NAME=${API_DATABASE_URL_SSLMODE_DISABLE}')
  }
  $svc = 'ihui-prometheus'
  $catalog[$svc] = @{
    start = 'Auto'; application = '${DEVENV_ROOT}\monitor\prometheus\prometheus-3.14.0.windows-amd64\prometheus.exe'; appParameters = '--config.file=${DEVENV_ROOT}\monitor\prometheus\prometheus.yml --storage.tsdb.path=${DEVENV_ROOT}\monitor\prometheus\data --storage.tsdb.retention.time=30d --web.listen-address=127.0.0.1:8815 --web.enable-lifecycle'; appDirectory = '${DEVENV_ROOT}\monitor\prometheus\prometheus-3.14.0.windows-amd64'
    appExit = 'Restart'
  }
  $svc = 'ihui-promtail'
  $catalog[$svc] = @{
    start = 'Manual'; application = 'C:\Program Files\PowerShell\7\pwsh.exe'; appParameters = '-NoProfile -ExecutionPolicy Bypass -File ${REPO_ROOT}\scripts\ops\promtail-run.ps1'; appDirectory = '${DEVENV_ROOT}\monitor\promtail'
    appExit = 'Restart'
  }
  $svc = 'IHUI-PUBLIC-EDGE'
  $catalog[$svc] = @{
    start = 'Auto'; application = '${DEVENV_ROOT}\runtimes\node\node.exe'; appParameters = '${REPO_ROOT}\deploy\win\ihui-local-edge.mjs'; appDirectory = '${REPO_ROOT}\deploy\win'
    appStdout = '${REPO_ROOT}\deploy\win\public-edge\public-edge.log'; appStderr = '${REPO_ROOT}\deploy\win\public-edge\public-edge.err'
    appExit = 'Restart'
    stopConsole = 45000; priority = 128; rotateFiles = 1; rotateOnline = 1; rotateBytes = 10485760
    env = @(
      'IHUI_LOCAL_EDGE_HOST_V4=192.168.1.37'
      'IHUI_LOCAL_EDGE_HOST_V6=::'
      'IHUI_LOCAL_EDGE_PORT=8443'
      'IHUI_LOCAL_EDGE_HOST=fast.aizhs.top'
      'IHUI_LOCAL_EDGE_CERT_PEM=${REPO_ROOT}\deploy\win\public-edge\lego\certificates\fast.aizhs.top.crt'
      'IHUI_LOCAL_EDGE_KEY_PEM=${REPO_ROOT}\deploy\win\public-edge\lego\certificates\fast.aizhs.top.key'
      'IHUI_LOCAL_EDGE_UPSTREAM_PORT=8801'
      'IHUI_LOCAL_EDGE_H2=1'
      'IHUI_LOCAL_EDGE_ALT_SVC=h3=":8444"; ma=604800; persist=1'
      'UV_THREADPOOL_SIZE=16'
      'IHUI_LOCAL_EDGE_INTERNAL_PORT=8445'
      'IHUI_LOCAL_EDGE_ALT_SVC_V4=h3=":8444"; ma=604800; persist=1'
    )
  }
  $svc = 'IHUI-PUBLIC-EDGE-H3'
  $catalog[$svc] = @{
    start = 'Auto'; application = '${DEVENV_ROOT}\tools\caddy\caddy.exe'; appParameters = 'run --config ${REPO_ROOT}\deploy\win\Caddyfile-quic --adapter caddyfile'; appDirectory = '${DEVENV_ROOT}\tools\caddy'
    appStdout = '${REPO_ROOT}\logs\public-edge-h3-stdout.log'; appStderr = '${REPO_ROOT}\logs\public-edge-h3-stderr.log'
    appExit = 'Restart'
    stopConsole = 45000; rotateFiles = 1; rotateOnline = 1; rotateBytes = 10485760
  }
  $svc = 'ihui-redis-exporter'
  $catalog[$svc] = @{
    start = 'Auto'; application = '${DEVENV_ROOT}\monitor\bin\redis_exporter.exe'; appParameters = '--redis.addr=localhost:8811 --redis.password= --web.listen-address=127.0.0.1:9121'; appDirectory = '${DEVENV_ROOT}\monitor\bin'
    appExit = 'Restart'
  }
  $svc = 'IHUI-RSSHUB'
  $catalog[$svc] = @{
    start = 'Manual'; application = '${DEVENV_ROOT}\runtimes\node22-lts\node.exe'; appParameters = '--harmony-temporal ${DEVENV_ROOT}\tools\rsshub\RSSHub\dist\index.mjs'; appDirectory = '${DEVENV_ROOT}\tools\rsshub\RSSHub'
    appExit = 'Restart'
    # 2027-01-02:dist 是生产构建(有 routes-d3d1daa6.mjs、没有 dev registry 要读的 dist/routes 目录)。
    # 不给 NODE_ENV=production 时 index.mjs 走 default 分支 createDevRegistry(dist/routes) ⇒ ENOENT 秒退 ⇒ nssm AppExit=Restart 节流把服务挂成 PAUSED。
    # 2027-01-02 安全收口:RSSHub 默认 LISTEN_INADDR_ANY=true 会监听 :: (全接口),被服务基线哨兵判为新增对外端口(breach)。
    # 它是只给本机 API 用的内部服务 ⇒ 显式 LISTEN_INADDR_ANY=false 只绑 127.0.0.1(实测 listen=127.0.0.1:1200、http=200)。
    env = @('NODE_ENV=production', 'LISTEN_INADDR_ANY=false')
  }
  $svc = 'IHUI-TMP-CHROME'
  $catalog[$svc] = @{
    start = 'Manual'; application = 'C:\Users\admin\AppData\Local\Google\Chrome\Application\chrome.exe'; appParameters = '--headless=new --no-sandbox --disable-gpu --disable-dev-shm-usage --hide-scrollbars --window-size=1440,900 --remote-debugging-port=9333 --user-data-dir=C:\tmp\cdp\profile about:blank'; appDirectory = 'C:\tmp\cdp'
    appExit = 'Restart'
  }
  $svc = 'IHUI-TUNNEL-WATCH'
  $catalog[$svc] = @{
    start = 'Manual'; application = 'C:\Program Files\PowerShell\7\pwsh.exe'; appParameters = '-NoProfile -ExecutionPolicy Bypass -File ${REPO_ROOT}\scripts\ops\watch-tunnel.ps1'; appDirectory = '${REPO_ROOT}'
    appExit = 'Restart'
  }
  $svc = 'IHUI-WEB-BLUE'
  $catalog[$svc] = @{
    start = 'Auto'; application = 'C:\Program Files\PowerShell\7\pwsh.exe'; appParameters = '-NoProfile -ExecutionPolicy Bypass -File ${REPO_ROOT}\deploy\prod-bundle\svc\run-web.ps1'; appDirectory = '${REPO_ROOT}\apps\web'
    appStdout = '${DEVENV_ROOT}\logs\web-blue-nssm.log'; appStderr = '${DEVENV_ROOT}\logs\web-blue-nssm.err.log'
    appExit = 'Restart'
    rotateFiles = 1; rotateOnline = 1; rotateBytes = 52428800
    env = @(
      'IHUI_WEB_PORT=8851'
      'IHUI_WEB_HOST=127.0.0.1'
      'IHUI_BUILD_DIST=.next-blue'
    )
  }
  $svc = 'IHUI-WEB-GREEN'
  $catalog[$svc] = @{
    start = 'Auto'; application = 'C:\Program Files\PowerShell\7\pwsh.exe'; appParameters = '-NoProfile -ExecutionPolicy Bypass -File ${REPO_ROOT}\deploy\prod-bundle\svc\run-web.ps1'; appDirectory = '${REPO_ROOT}\apps\web'
    appStdout = '${DEVENV_ROOT}\logs\web-green-nssm.log'; appStderr = '${DEVENV_ROOT}\logs\web-green-nssm.err.log'
    appExit = 'Restart'
    rotateFiles = 1; rotateOnline = 1; rotateBytes = 52428800
    env = @(
      'IHUI_WEB_PORT=8852'
      'IHUI_WEB_HOST=127.0.0.1'
      'IHUI_BUILD_DIST=.next-green'
    )
  }
  $svc = 'IHUI-WEB-ROUTER'
  $catalog[$svc] = @{
    start = 'Auto'; application = '${DEVENV_ROOT}\runtimes\node\node.exe'; appParameters = '${REPO_ROOT}\deploy\win\ihui-router-supervisor.mjs'; appDirectory = '${REPO_ROOT}\deploy\win'
    appStdout = '${DEVENV_ROOT}\logs\web-router-nssm.log'; appStderr = '${DEVENV_ROOT}\logs\web-router-nssm.err.log'
    appExit = 'Restart'
    rotateFiles = 1; rotateOnline = 1; rotateBytes = 10485760
    env = @(
      'IHUI_BG_ROUTER_HOST=0.0.0.0'
      'IHUI_BG_ROUTER_PORT=8801'
      'IHUI_BG_STATE=${REPO_ROOT}\deploy\run\web-bluegreen.json'
      'IHUI_BG_PORT_BLUE=8851'
      'IHUI_BG_PORT_GREEN=8852'
      'IHUI_BG_UPSTREAM_HOST=127.0.0.1'
      'IHUI_BG_HEALTH_PATH=/'
      'IHUI_BG_HEALTH_MATCH=<!DOCTYPE html'
    )
  }
  $svc = 'ihui-windows-exporter'
  $catalog[$svc] = @{
    start = 'Auto'; application = '${DEVENV_ROOT}\monitor\bin\windows_exporter.exe'; appParameters = '--web.listen-address=127.0.0.1:9182 --config.file=${DEVENV_ROOT}\monitor\bin\web-config.yml'; appDirectory = '${DEVENV_ROOT}\monitor\bin'
    appExit = 'Restart'
  }
  $svc = 'TaxSessionKeepalive'
  $catalog[$svc] = @{
    start = 'Auto'; application = 'C:\Program Files\PowerShell\7\pwsh.exe'; appParameters = '-NoProfile -ExecutionPolicy Bypass -File "${REPO_ROOT}\deploy\prod-bundle\svc\run-tax-keepalive.ps1"'; appDirectory = '${REPO_ROOT}\apps\api'
    appStdout = '${DEVENV_ROOT}\logs\tax-session-keepalive.log'; appStderr = '${DEVENV_ROOT}\logs\tax-session-keepalive.err.log'
    appExit = 'Restart'
    restartDelay = 5000; throttle = 5000; rotateFiles = 1; rotateOnline = 1; rotateBytes = 10485760
  }

# ── 以下为对账/收敛逻辑（不调用 nssm.exe，只走 sc.exe 与注册表）────────────────

# 注意：函数内的说明行必须直写控制台，不能用 Write-Output（会被当成函数返回值吞掉）
function Write-Line {
  param([string]$Text = '')
  [Console]::Out.WriteLine($Text)
}

$StringFields = [ordered]@{
  application   = @{ Reg = 'Application';   Path = $true }
  appParameters = @{ Reg = 'AppParameters'; Path = $false }
  appDirectory  = @{ Reg = 'AppDirectory';  Path = $true }
  appStdout     = @{ Reg = 'AppStdout';     Path = $true }
  appStderr     = @{ Reg = 'AppStderr';     Path = $true }
}
$DwordFields = [ordered]@{
  restartDelay = 'AppRestartDelay'
  throttle     = 'AppThrottle'
  stopConsole  = 'AppStopMethodConsole'
  priority     = 'AppPriority'
  rotateFiles  = 'AppRotateFiles'
  rotateOnline = 'AppRotateOnline'
  rotateBytes  = 'AppRotateBytes'
}

function Normalize-PathText {
  param([string]$Text)
  if ($null -eq $Text) { return '' }
  return $Text.Trim().Trim('"').Replace('/', '\')
}

function Get-LiveState {
  param([string]$Name)
  $svc = Get-CimInstance Win32_Service -Filter ("Name='" + $Name.Replace("'", "''") + "'") -ErrorAction SilentlyContinue
  $base = "HKLM:\SYSTEM\CurrentControlSet\Services\$Name"
  $skey = Get-ItemProperty -LiteralPath $base -ErrorAction SilentlyContinue
  $pkey = Get-Item -LiteralPath "$base\Parameters" -ErrorAction SilentlyContinue
  $pv = $null
  if ($pkey) { $pv = Get-ItemProperty -LiteralPath "$base\Parameters" }
  $exitKey = Get-Item -LiteralPath "$base\Parameters\AppExit" -ErrorAction SilentlyContinue
  $vals = @{}
  if ($pv) { foreach ($prop in $pv.PSObject.Properties) { if ($prop.Name -notmatch '^PS') { $vals[$prop.Name] = $prop.Value } } }
  [pscustomobject]@{
    Exists      = [bool]$svc
    PathName    = if ($svc) { [string]$svc.PathName } else { '' }
    StartMode   = if ($svc) { [string]$svc.StartMode } else { '' }
    State       = if ($svc) { [string]$svc.State } else { '' }
    Depends     = if ($skey) { @($skey.DependOnService | Where-Object { $_ }) } else { @() }
    ParamExists = [bool]$pkey
    Values      = $vals
    AppExit     = if ($exitKey) { [string]$exitKey.GetValue('') } else { '' }
  }
}

function Get-ExpectedStartMode {
  param([string]$Start)
  switch ($Start) { 'Auto' { return 'Auto' } 'Manual' { return 'Manual' } 'Disabled' { return 'Disabled' } default { return 'Manual' } }
}
function Get-ScStartToken {
  param([string]$Start)
  switch ($Start) { 'Auto' { return 'auto' } 'Disabled' { return 'disabled' } default { return 'demand' } }
}
function Get-WantDeps {
  param([hashtable]$Def)
  if (-not $Def.depends) { return @() }
  return @($Def.depends -split ',' | ForEach-Object { $_.Trim() } | Where-Object { $_ })
}

function Get-ServiceDrift {
  param([string]$Name, [hashtable]$Def)
  $live = Get-LiveState -Name $Name
  if (-not $live.Exists) { return [pscustomobject]@{ Name = $Name; Missing = $true; Diffs = @('service-missing') } }
  $diffs = New-Object System.Collections.Generic.List[string]

  $wantPath = Normalize-PathText $NssmExe
  $gotPath = Normalize-PathText $live.PathName
  if ($gotPath -ine $wantPath) { $diffs.Add("imagePath: '$($live.PathName)' -> '$NssmExe'") }

  $wantStart = Get-ExpectedStartMode $Def.start
  if ($live.StartMode -ine $wantStart) { $diffs.Add("start: $($live.StartMode) -> $wantStart") }

  $wantDeps = @(Get-WantDeps $Def)
  $gotDeps = @($live.Depends)
  if ((@($gotDeps | Sort-Object) -join ',') -ine (@($wantDeps | Sort-Object) -join ',')) {
    $diffs.Add("depends: [$($gotDeps -join ',')] -> [$($wantDeps -join ',')]")
  }

  foreach ($f in $StringFields.Keys) {
    $want = Expand-CatalogText ([string]$Def[$f])
    $got = ''
    if ($live.Values.ContainsKey($StringFields[$f].Reg)) { $got = [string]$live.Values[$StringFields[$f].Reg] }
    if ($StringFields[$f].Path) {
      $cmpWant = Normalize-PathText $want
      $cmpGot = Normalize-PathText $got
    } else {
      $cmpWant = $want.Trim()
      $cmpGot = $got.Trim()
    }
    if ($cmpWant -ine $cmpGot) { $diffs.Add("${f}: '$got' -> '$want'") }
  }

  foreach ($f in $DwordFields.Keys) {
    $reg = $DwordFields[$f]
    $want = $Def[$f]
    $got = $null
    if ($live.Values.ContainsKey($reg)) { $got = [int64]$live.Values[$reg] }
    $wantVal = $null
    if ($null -ne $want -and "$want" -ne '') { $wantVal = [int64]$want }
    if (($null -eq $got) -ne ($null -eq $wantVal) -or ($null -ne $got -and $got -ne $wantVal)) {
      $g = if ($null -eq $got) { '(未设置)' } else { "$got" }
      $w = if ($null -eq $wantVal) { '(未设置)' } else { "$wantVal" }
      $diffs.Add("$f($reg): $g -> $w")
    }
  }

  $wantEnv = @()
  if ($Def.env) { $wantEnv = @($Def.env | Where-Object { $_ } | ForEach-Object { Expand-CatalogText ([string]$_) }) }
  $gotEnv = @()
  if ($live.Values.ContainsKey('AppEnvironmentExtra')) {
    $gotEnv = @($live.Values['AppEnvironmentExtra'] | Where-Object { $null -ne $_ -and $_ -ne '' })
  }
  if ((@($gotEnv) -join "`n") -cne (@($wantEnv) -join "`n")) {
    $diffs.Add("env: $($gotEnv.Count) 行 -> $($wantEnv.Count) 行")
  }

  if ($Def.appExit -and ($live.AppExit -ine [string]$Def.appExit)) {
    $gotExit = if ($live.AppExit) { $live.AppExit } else { '(未设置)' }
    $diffs.Add("appExit: $gotExit -> $($Def.appExit)")
  }

  return [pscustomobject]@{ Name = $Name; Missing = $false; Diffs = @($diffs) }
}

function Set-RegValue {
  param([string]$KeyPath, [string]$Name, $Value, [string]$Kind)
  $key = Get-Item -LiteralPath $KeyPath -ErrorAction SilentlyContinue
  if (-not $key) { $key = New-Item -Path $KeyPath -Force }
  $isEmpty = $false
  if ($null -eq $Value) { $isEmpty = $true }
  elseif ($Value -is [string] -and $Value -eq '') { $isEmpty = $true }
  elseif ($Value -is [array] -and @($Value | Where-Object { $_ -ne '' }).Count -eq 0) { $isEmpty = $true }
  if ($isEmpty) {
    if (@($key.GetValueNames()) -contains $Name) {
      Remove-ItemProperty -LiteralPath $KeyPath -Name $Name -ErrorAction SilentlyContinue
    }
    return
  }
  if (@($key.GetValueNames()) -contains $Name) {
    Set-ItemProperty -LiteralPath $KeyPath -Name $Name -Value $Value
  } else {
    New-ItemProperty -LiteralPath $KeyPath -Name $Name -Value $Value -PropertyType $Kind -Force | Out-Null
  }
}

function Invoke-ApplyService {
  param([string]$Name, [hashtable]$Def)
  $live = Get-LiveState -Name $Name
  $changedService = $false
  $base = "HKLM:\SYSTEM\CurrentControlSet\Services\$Name"
  $paramsPath = "$base\Parameters"
  $quotedExe = '"' + $NssmExe + '"'
  $scStart = Get-ScStartToken $Def.start

  if (-not $live.Exists) {
    $out = & sc.exe create $Name binPath= $quotedExe start= $scStart 2>&1
    if ($LASTEXITCODE -ne 0) { throw "sc.exe create $Name 失败: $($out -join ' ')" }
    $changedService = $true
  } else {
    $wantPath = Normalize-PathText $NssmExe
    $gotPath = Normalize-PathText $live.PathName
    $wantStart = Get-ExpectedStartMode $Def.start
    if ($gotPath -ine $wantPath -or $live.StartMode -ine $wantStart) {
      $out = & sc.exe config $Name binPath= $quotedExe start= $scStart 2>&1
      if ($LASTEXITCODE -ne 0) { throw "sc.exe config $Name 失败: $($out -join ' ')" }
      $changedService = $true
    }
    $wantDeps = @(Get-WantDeps $Def)
    $gotDeps = @($live.Depends)
    if ((@($gotDeps | Sort-Object) -join ',') -ine (@($wantDeps | Sort-Object) -join ',')) {
      $dependArg = if ($wantDeps.Count -gt 0) { $wantDeps -join '/' } else { '/' }
      $out = & sc.exe config $Name depend= $dependArg 2>&1
      if ($LASTEXITCODE -ne 0) { throw "sc.exe config $Name depend 失败: $($out -join ' ')" }
      $changedService = $true
    }
  }

  if (-not (Test-Path -LiteralPath $paramsPath)) { New-Item -Path $paramsPath -Force | Out-Null }

  foreach ($f in $StringFields.Keys) {
    $val = Expand-CatalogText ([string]$Def[$f])
    Set-RegValue -KeyPath $paramsPath -Name $StringFields[$f].Reg -Value $val -Kind 'ExpandString'
  }
  foreach ($f in $DwordFields.Keys) {
    $val = $Def[$f]
    if ($null -eq $val -or "$val" -eq '') {
      Set-RegValue -KeyPath $paramsPath -Name $DwordFields[$f] -Value $null -Kind 'DWord'
    } else {
      Set-RegValue -KeyPath $paramsPath -Name $DwordFields[$f] -Value ([int]$val) -Kind 'DWord'
    }
  }
  $wantEnv = @()
  if ($Def.env) { $wantEnv = @($Def.env | Where-Object { $_ } | ForEach-Object { Expand-CatalogText ([string]$_) }) }
  Set-RegValue -KeyPath $paramsPath -Name 'AppEnvironmentExtra' -Value ([string[]]$wantEnv) -Kind 'MultiString'

  if ($Def.appExit) {
    $exitPath = "$paramsPath\AppExit"
    if (-not (Test-Path -LiteralPath $exitPath)) { New-Item -Path $exitPath -Force | Out-Null }
    Set-Item -LiteralPath $exitPath -Value ([string]$Def.appExit)
  }

  $suffix = ''
  if ($changedService) { $suffix = '（服务类型/镜像路径/依赖已改，下次启动生效）' }
  Write-Line ("[APPLY] {0} 已收敛{1}" -f $Name, $suffix)
}

function Get-ExtraNssmServices {
  $known = @{}
  foreach ($k in $catalog.Keys) { $known[[string]$k] = $true }
  $extras = New-Object System.Collections.Generic.List[string]
  foreach ($s in (Get-CimInstance Win32_Service | Where-Object { $_.PathName -match 'nssm' })) {
    if (-not $known.ContainsKey([string]$s.Name)) { $extras.Add([string]$s.Name) }
  }
  return @($extras | Sort-Object)
}

function Invoke-VerifyReport {
  $drifts = New-Object System.Collections.Generic.List[object]
  $okCount = 0
  foreach ($n in $catalog.Keys) {
    $r = Get-ServiceDrift -Name $n -Def $catalog[$n]
    if ($r.Missing -or $r.Diffs.Count -gt 0) { $drifts.Add($r) } else { $okCount++ }
  }
  $extras = @(Get-ExtraNssmServices)
  $isOk = ($drifts.Count -eq 0 -and $extras.Count -eq 0)
  if ($Json) {
    $payload = [ordered]@{
      ok       = $isOk
      mode     = if ($Apply) { 'apply' } else { 'verify' }
      total    = $catalog.Count
      okCount  = $okCount
      nssmExe  = $NssmExe
      drifts   = @($drifts | ForEach-Object { [ordered]@{ name = $_.Name; missing = $_.Missing; diffs = @($_.Diffs) } })
      extras   = @($extras)
    }
    Write-Line ($payload | ConvertTo-Json -Depth 5)
  } else {
    foreach ($d in $drifts) {
      if ($d.Missing) { Write-Line ("[MISSING] {0}" -f $d.Name) }
      else {
        Write-Line ("[DRIFT] {0}" -f $d.Name)
        foreach ($x in $d.Diffs) { Write-Line ("         - {0}" -f $x) }
      }
    }
    foreach ($e in $extras) { Write-Line ("[EXTRA] {0}（本机 NSSM 服务不在清单）" -f $e) }
    $missingCount = @($drifts | Where-Object { $_.Missing }).Count
    $driftCount = @($drifts | Where-Object { -not $_.Missing }).Count
    Write-Line ("RESULT total={0} ok={1} drift={2} missing={3} extra={4} nssmExe={5}" -f $catalog.Count, $okCount, $driftCount, $missingCount, $extras.Count, $NssmExe)
  }
  return $isOk
}

if ($Apply) {
  $isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
  if (-not $isAdmin) {
    Write-Error '需要管理员权限：请用提权 PowerShell 运行本脚本（Start-Process pwsh -Verb RunAs ...）。'
    exit 3
  }
  if (-not (Test-Path -LiteralPath $NssmExe)) {
    Write-Error "找不到统一 NSSM 二进制：$NssmExe"
    exit 2
  }
  $failed = New-Object System.Collections.Generic.List[string]
  foreach ($n in $catalog.Keys) {
    try { Invoke-ApplyService -Name $n -Def $catalog[$n] }
    catch { $failed.Add(("{0}: {1}" -f $n, $_.Exception.Message)) }
  }
  if ($failed.Count -gt 0) {
    foreach ($x in $failed) { Write-Line ("[FAIL] {0}" -f $x) }
  }
  $isOk = Invoke-VerifyReport
  if ($failed.Count -gt 0 -or -not $isOk) { exit 1 }
  exit 0
}

$verifyOk = Invoke-VerifyReport
if ($verifyOk) { exit 0 } else { exit 1 }

# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
