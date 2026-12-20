# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 税局会话独立保活进程启动器 + 看门狗（2026-12-18 立，2026-12-18 加固）
# 由 Windows 服务 TaxSessionKeepalive 调用；不依赖 API 蓝绿进程，发布/重启期间仍持续保活。
# 看门狗：子进程退出 3 秒内重拉；心跳文件超过 3 分钟未更新视为卡死，强制杀掉进程树后重拉。
$env:PATH = "C:\DevEnv\runtimes\node22;C:\DevEnv\runtimes\node;C:\DevEnv\tools\npm-global;$env:PATH"
try {
  [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
  $OutputEncoding = [System.Text.UTF8Encoding]::new($false)
} catch {}

$ihuiRootCommon = Join-Path $PSScriptRoot '..\..\..\deploy\win\ihui-root-common.ps1'
if (-not (Test-Path -LiteralPath $ihuiRootCommon)) {
    throw "run-tax-keepalive.ps1: 自 $PSScriptRoot 上溯 3 级未命中 deploy\win\ihui-root-common.ps1(实算:$ihuiRootCommon)"
}
. $ihuiRootCommon
$Root = Resolve-IhuiProjectRoot -StartDir $PSScriptRoot
$ApiDir = Join-Path $Root 'apps\api'
Set-Location $ApiDir

$tsxLoaderUri = ([Uri](Join-Path $Root 'apps\api\node_modules\tsx\dist\loader.mjs')).AbsoluteUri
$nodeExe = $env:IHUI_NODE_EXE
if (-not $nodeExe -or -not (Test-Path -LiteralPath $nodeExe)) { $nodeExe = $null }
if (-not $nodeExe) {
  foreach ($candidate in @(
    'C:\DevEnv\runtimes\node22\node.exe',
    'C:\DevEnv\runtimes\node\node.exe',
    'D:\DevEnv\runtimes\node22\node.exe',
    'D:\DevEnv\runtimes\node\node.exe'
  )) {
    if (Test-Path -LiteralPath $candidate) { $nodeExe = $candidate; break }
  }
}
if (-not $nodeExe -or -not (Test-Path -LiteralPath $nodeExe)) {
  $nodeCmd = Get-Command node.exe -ErrorAction SilentlyContinue
  if ($nodeCmd -and (Test-Path -LiteralPath $nodeCmd.Source)) { $nodeExe = $nodeCmd.Source }
}
if (-not $nodeExe -or -not (Test-Path -LiteralPath $nodeExe)) {
  throw "run-tax-keepalive.ps1: 找不到可执行的 node.exe,拒绝启动税局独立保活服务"
}

$nodeArgs = @(
  '--require', (Join-Path $Root 'apps\api\node_modules\tsx\dist\preflight.cjs'),
  '--import', $tsxLoaderUri,
  'src/workers/tax-session-keepalive-worker.ts'
)

$heartbeatFile = 'C:\DevEnv\logs\tax-session-keepalive.heartbeat.json'
$backupFile = 'C:\DevEnv\logs\tax-session-keepalive.session.enc'
$env:TAX_KEEPALIVE_HEARTBEAT_FILE = $heartbeatFile
$env:TAX_KEEPALIVE_BACKUP_FILE = $backupFile
# 桌面端（智汇AI）内置浏览器静默重授权桥：保活进程以 LocalSystem 运行，%LOCALAPPDATA%
# 指向系统配置目录、看不到运行桌面端的用户目录，这里显式指向桌面端写快照的真实位置
# （换目录/多用户部署时用环境变量 TAX_DESKTOP_SNAPSHOT_FILE 覆盖即可）。
if (-not $env:TAX_DESKTOP_SNAPSHOT_FILE) {
  $desktopSnapshot = 'C:\Users\admin\AppData\Local\com.ihui.desktop\etax-session.json'
  if (Test-Path -LiteralPath (Split-Path -Parent $desktopSnapshot)) {
    $env:TAX_DESKTOP_SNAPSHOT_FILE = $desktopSnapshot
  }
}
$heartbeatStaleSeconds = 180
$restartDelaySeconds = 3

function Start-KeepaliveWorker {
  $psi = [System.Diagnostics.ProcessStartInfo]::new()
  $psi.FileName = $nodeExe
  $psi.WorkingDirectory = $ApiDir
  $psi.UseShellExecute = $false
  foreach ($arg in $nodeArgs) { [void]$psi.ArgumentList.Add($arg) }
  [System.Diagnostics.Process]::Start($psi)
}

function Stop-KeepaliveWorker {
  param([System.Diagnostics.Process]$WorkerProcess, [string]$Reason)
  if (-not $WorkerProcess) { return }
  try {
    Write-Output "[tax-keepalive-watchdog] $Reason，强杀子进程 pid=$($WorkerProcess.Id)"
    $WorkerProcess.Kill($true)
    [void]$WorkerProcess.WaitForExit(5000)
  } catch {
    try { Stop-Process -Id $WorkerProcess.Id -Force -ErrorAction SilentlyContinue } catch {}
  }
}

Remove-Item -LiteralPath $heartbeatFile -Force -ErrorAction SilentlyContinue
$worker = $null
$workerStartedAt = Get-Date

while ($true) {
  if ($null -eq $worker -or $worker.HasExited) {
    if ($worker) {
      $exitCode = '未知'
      try { $exitCode = $worker.ExitCode } catch {}
      Write-Output "[tax-keepalive-watchdog] 保活子进程已退出(code=$exitCode)，${restartDelaySeconds} 秒后重拉"
    }
    Start-Sleep -Seconds $restartDelaySeconds
    $worker = Start-KeepaliveWorker
    $workerStartedAt = Get-Date
    Write-Output "[tax-keepalive-watchdog] 已启动保活子进程 pid=$($worker.Id)"
    continue
  }

  Start-Sleep -Seconds 10
  $now = Get-Date
  $heartbeatAgeSeconds = 0.0
  if (Test-Path -LiteralPath $heartbeatFile) {
    try {
      $raw = Get-Content -LiteralPath $heartbeatFile -Raw -ErrorAction Stop
      $heartbeat = $raw | ConvertFrom-Json -ErrorAction Stop
      $epochMs = [int64]$heartbeat.epochMs
      if ($epochMs -gt 0) {
        $heartbeatAt = [DateTimeOffset]::FromUnixTimeMilliseconds($epochMs).UtcDateTime
        $heartbeatAgeSeconds = ($now.ToUniversalTime() - $heartbeatAt).TotalSeconds
      } else {
        $heartbeatAgeSeconds = ($now - $workerStartedAt).TotalSeconds
      }
    } catch {
      $heartbeatAgeSeconds = $heartbeatStaleSeconds + 1
    }
  } else {
    $heartbeatAgeSeconds = ($now - $workerStartedAt).TotalSeconds
  }

  $sinceStartSeconds = ($now - $workerStartedAt).TotalSeconds
  if ($sinceStartSeconds -gt 45 -and $heartbeatAgeSeconds -gt $heartbeatStaleSeconds) {
    Stop-KeepaliveWorker -WorkerProcess $worker -Reason ("心跳已 {0:N0} 秒未更新" -f $heartbeatAgeSeconds)
    $worker = $null
  }
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
