#requires -Version 7
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 把"本机自治底座"导出成仓库内声明清单(services + tasks + 外置件清单)。
# 目的:换一台 Windows 机器时,bootstrap-autonomy.ps1 能照着这份清单把同一套自愈骨架装回去。
# 只导出"怎么装",不导出任何密钥内容 —— token/.env/数据库数据只登记路径,内容必须人带。
# 输出位置从脚本自身位置推导仓库根(AGENTS §18:禁止写死盘符),可用 -Out 覆盖。
param(
  [string]$Out = ''
)
$ErrorActionPreference = 'Stop'
if (-not $Out) {
  $repoRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
  $Out = Join-Path (Join-Path (Join-Path $repoRoot 'deploy') 'win') 'autonomy-manifest.json'
}
# 查 NSSM 服务配置一律读注册表（2026-12-27）：nssm.exe 2.24 在无控制台隐藏会话里调用会弹帮助/错误窗口并挂住会话；
# 这里只读 Parameters 键，不启动任何子进程。与 deploy/win/nssm-service-reconcile.ps1 同一取数面。
function NssmGet([string]$svc, [string]$key) {
  $p = Get-ItemProperty -LiteralPath ("HKLM:\SYSTEM\CurrentControlSet\Services\$svc\Parameters") -ErrorAction SilentlyContinue
  if ($null -eq $p) { return $null }
  $v = $p.$key
  if ($null -eq $v) { return $null }
  return ([string]$v).Trim()
}

$services = @()
$svcList = Get-CimInstance Win32_Service | Where-Object { $_.Name -match '^(IHUI|ihui-|Cloudflared|Keycloak)' } | Sort-Object Name
foreach ($s in $svcList) {
  $start = switch ($s.StartMode) { 'Auto' { 'SERVICE_AUTO_START' } 'Manual' { 'SERVICE_DEMAND_START' } 'Disabled' { 'SERVICE_DISABLED' } default { 'SERVICE_DEMAND_START' } }
  $services += [ordered]@{
    name         = $s.Name
    application  = (NssmGet $s.Name 'Application')
    appDirectory = (NssmGet $s.Name 'AppDirectory')
    appParameters= (NssmGet $s.Name 'AppParameters')
    start        = $start
    account      = $s.StartName
  }
}

$tasks = @()
foreach ($line in (schtasks /Query /FO CSV /NH 2>$null | Select-Object -Skip 1)) {
  $name = ($line -split '","')[0].Trim('"')
  if ($name -notmatch 'IHUI') { continue }
  $xml = (schtasks /Query /TN $name /XML 2>$null | Out-String)
  if (-not $xml.Trim()) { continue }
  $tasks += [ordered]@{ name = $name; xml = $xml }
}

$external = @(
  @{ path = 'C:\ProgramData\cloudflared\token'; why = 'Cloudflared 隧道 token(密钥,须人工带)' },
  @{ path = 'C:\ProgramData\cloudflared\token-api-dedicated'; why = 'API 专用隧道 token(密钥,须人工带)' },
  @{ path = 'D:\DevEnv\runtimes'; why = 'node / pgsql / 等运行时' },
  @{ path = 'D:\DevEnv\ihui-prod'; why = '生产仓(部署目标)' },
  @{ path = 'D:\DevEnv\ihui-jobs'; why = '部署环脚本目录(仓库外)' },
  @{ path = 'D:\DevEnv\data\pgdata'; why = 'PostgreSQL 数据目录(数据须人工带)' },
  @{ path = 'D:\DevEnv\monitor\promtail\promtail-config.yml'; why = 'promtail 采集配置' },
  @{ path = 'D:\DevEnv\ihui-prod\deploy\run'; why = '蓝绿运行态(api/web bluegreen.json)' }
)

$manifest = [ordered]@{
  version  = 1
  exportedAt = (Get-Date).ToString('o')
  root     = $repoRoot   # 自推(脚本所在仓库根),不写死盘符
  env      = 'D:\DevEnv' # 生产运行时约定目录(node/pgsql/venv 所在),不属于仓库根,无法自推
  services = $services
  tasks    = $tasks
  external = $external
}

$dir = Split-Path -Parent $Out
if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir | Out-Null }
[IO.File]::WriteAllText($Out, ($manifest | ConvertTo-Json -Depth 8), [Text.UTF8Encoding]::new($false))
Write-Output ("manifest: {0} 服务={1} 任务={2} 外置件={3}" -f $Out, $services.Count, $tasks.Count, $external.Count)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
