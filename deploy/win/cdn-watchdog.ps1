# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# [已退役 · 2027-01-01 收口] 旧 :80 看门狗脚本。
# 现唯一运行载体是 nssm 服务 IHUI-IMAGE-CDN(High 优先级/Auto/自动重启/SCM 恢复)。
# 本脚本仅供历史回退查阅,不再被任何计划任务或服务调用;若被误调度,检测到
# IHUI-IMAGE-CDN 服务在位会立即退出,绝不另起第二份 cdn-server 抢 :80。
$ErrorActionPreference = 'Stop'
if (Get-Service -Name 'IHUI-IMAGE-CDN' -ErrorAction SilentlyContinue) { exit 0 }
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }

$deployDir = Split-Path $MyInvocation.MyCommand.Path -Parent | Split-Path -Parent
$serverJs = Join-Path $deployDir 'cdn-server.js'
$rootDir = Join-Path $deployDir 'server-root'
$logDir = Join-Path (Split-Path $deployDir -Parent) 'logs'
if (-not (Test-Path $logDir)) { New-Item -ItemType Directory -Force -Path $logDir | Out-Null }
$log = Join-Path $logDir 'cdn-watchdog.log'
$svcLog = Join-Path $logDir 'svc-imagecdn.log'
$svcErrLog = Join-Path $logDir 'svc-imagecdn.err.log'

# 稳定位优先,避开 .workbuddy 自升级目录(服务/任务身份解析的 PATH 不可靠)。
$node = $null
foreach ($c in @(
    'C:\Program Files\nodejs\node.exe',
    'C:\PROGRA~1\nodejs\node.exe',
    (Join-Path $env:SystemDrive 'DevEnv\runtimes\node22\node.exe'),
    (Join-Path $env:SystemDrive 'DevEnv\runtimes\node\node.exe'),
    'D:\DevEnv\runtimes\node22\node.exe',
    'D:\DevEnv\runtimes\node\node.exe'
  )) {
  if ($c -and (Test-Path $c)) { $node = $c; break }
}
if (-not $node) { throw '找不到稳定位 node.exe' }

$listen = Get-NetTCPConnection -LocalPort 80 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
if ($listen) { exit 0 }

$stamp = (Get-Date).ToString('yyyy-MM-dd HH:mm:ss')
Add-Content -Path $log -Value "[$stamp] :80 无监听 ⇒ 拉起 cdn-server"
Start-Process -FilePath $node -WorkingDirectory $deployDir -WindowStyle Hidden `
  -RedirectStandardOutput $svcLog -RedirectStandardError $svcErrLog `
  -ArgumentList @($serverJs, '--root', $rootDir, '--http-port', '80', '--host', '127.0.0.1')
Start-Sleep -Seconds 3
$again = Get-NetTCPConnection -LocalPort 80 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
if ($again) {
  Add-Content -Path $log -Value "[$stamp] 拉起成功 pid=$($again.OwningProcess)"
} else {
  Add-Content -Path $log -Value "[$stamp] 拉起后 3 秒仍无监听,查 $svcErrLog"
  exit 2
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
