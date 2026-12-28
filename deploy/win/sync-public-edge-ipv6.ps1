# 公网直连边缘双栈 DNS 兜底同步（零成本）：
# 计划任务 IHUI-PublicEdgeIPv6Sync 每 2 分钟静默调用用户态快速同步脚本一次（--once），
# 把 fast.aizhs.top 的 AAAA / A 同步到当前公网地址；正常 5 秒级自愈由常驻进程
# watch-public-edge-ipv6-fast.mjs 承担，二者共用同一份探测/更新逻辑（单一真相源）。
# 本脚本只额外保证边缘 IPv6 监听保持通配 ::（换前缀无需重启服务）；无公网地址/查询失败不乱写。
param([switch]$DryRun)

$ErrorActionPreference = 'Stop'
$DesiredBindV6 = '::'
$ServiceName = 'IHUI-PUBLIC-EDGE'
$SvcParamsKey = 'SYSTEM\CurrentControlSet\Services\IHUI-PUBLIC-EDGE\Parameters'

$repoRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
$logDir = Join-Path $repoRoot 'logs'
if (-not (Test-Path -LiteralPath $logDir)) { New-Item -ItemType Directory -Force -Path $logDir | Out-Null }
$logFile = Join-Path $logDir 'public-edge-ipv6-sync.log'
$stateFile = Join-Path $logDir 'public-edge-ipv6-sync.state.json'
$fastStateFile = Join-Path $logDir 'public-edge-ipv6-fast.state.json'
$watcher = Join-Path $PSScriptRoot 'watch-public-edge-ipv6-fast.mjs'

function Log([string]$m) {
  $line = '[' + (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '] ' + $m
  try { Add-Content -LiteralPath $logFile -Value $line -Encoding utf8 } catch {}
}

# 1) 保证公共服务 IPv6 监听地址仍是通配 ::（旧版本若被写回具体地址，换前缀后会断流）
$svcV6 = ''
try {
  $k = [Microsoft.Win32.Registry]::LocalMachine.OpenSubKey($SvcParamsKey, $false)
  if ($k) {
    $envLines = [string[]]$k.GetValue('AppEnvironmentExtra')
    $k.Close()
    foreach ($e in $envLines) { if ($e -like 'IHUI_LOCAL_EDGE_HOST_V6=*') { $svcV6 = $e.Substring('IHUI_LOCAL_EDGE_HOST_V6='.Length).ToLowerInvariant() } }
  }
} catch {}
if ($svcV6 -ne $DesiredBindV6) {
  if ($DryRun) {
    Log ('[DryRun] 服务环境 HOST_V6=' + $svcV6 + '，需要改为 ' + $DesiredBindV6)
  } else {
    try {
      $k2 = [Microsoft.Win32.Registry]::LocalMachine.OpenSubKey($SvcParamsKey, $true)
      if (-not $k2) { throw '打不开服务参数注册表键（需要管理员/SYSTEM）' }
      $old = [string[]]$k2.GetValue('AppEnvironmentExtra')
      $out = New-Object System.Collections.Generic.List[string]
      $replaced = $false
      foreach ($e in $old) {
        if ($e -like 'IHUI_LOCAL_EDGE_HOST_V6=*') { $out.Add('IHUI_LOCAL_EDGE_HOST_V6=' + $DesiredBindV6); $replaced = $true }
        else { $out.Add($e) }
      }
      if (-not $replaced) { $out.Add('IHUI_LOCAL_EDGE_HOST_V6=' + $DesiredBindV6) }
      $k2.SetValue('AppEnvironmentExtra', [string[]]$out.ToArray(), [Microsoft.Win32.RegistryValueKind]::MultiString)
      $k2.Close()
      Log ('已写入服务环境 IHUI_LOCAL_EDGE_HOST_V6=' + $DesiredBindV6)
      Restart-Service -Name $ServiceName -Force -ErrorAction Stop
      Log ('已重启服务 ' + $ServiceName)
    } catch {
      Log ('修正服务监听失败(继续尝试同步 DNS): ' + $_.Exception.Message)
    }
  }
}

# 2) 复用同一份双栈快速同步逻辑跑一次（Node 路径从仓库旁运行时推导，找不到再退 PATH）
if (-not (Test-Path -LiteralPath $watcher)) { Log ('缺少同步脚本: ' + $watcher); exit 1 }
$nodeExe = Join-Path (Split-Path -Parent $repoRoot) 'runtimes\node22-lts\node.exe'
if (-not (Test-Path -LiteralPath $nodeExe)) {
  try { $nodeExe = (Get-Command node -ErrorAction Stop).Source } catch { Log '找不到 node.exe，放弃本次同步'; exit 1 }
}
$argsList = @($watcher, '--once')
if ($DryRun) { $argsList += '--dry-run' }
$out = & $nodeExe @argsList 2>&1 | Out-String
$code = $LASTEXITCODE
if ($code -ne 0) { Log ('同步脚本退出码 ' + $code + '：' + $out.Trim().Substring(0, [Math]::Min(300, $out.Trim().Length))) }

# 3) 把结果落一份系统任务状态（快速脚本已写权威状态），便于既有巡检读取
try {
  $st = (Get-Content -LiteralPath $fastStateFile -Raw -ErrorAction Stop | ConvertFrom-Json)
  $st | Add-Member -NotePropertyName fallbackAt -NotePropertyValue (Get-Date -Format o) -Force
  ($st | ConvertTo-Json -Depth 6) | Set-Content -LiteralPath $stateFile -Encoding utf8
} catch {
  try { @{ checkedAt = (Get-Date -Format o); result = 'unknown'; error = '无法读取快速同步状态' } | ConvertTo-Json | Set-Content -LiteralPath $stateFile -Encoding utf8 } catch {}
}
exit $code